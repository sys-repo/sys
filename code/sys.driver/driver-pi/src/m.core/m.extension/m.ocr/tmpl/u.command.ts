import type { CommandInput, CommandOutput, CommandRunner, OcrPolicy } from './t.ts';
import { formatStderr, toErrorMessage } from './u.result.ts';

const COMMAND_STDOUT_BYTES = 64_000;
const COMMAND_STDERR_BYTES = 64_000;
const COMMAND_KILL_GRACE_MS = 1_000;

type CapturedStream = {
  readonly data: Uint8Array;
  readonly truncated: boolean;
  readonly failed?: true;
};

type CapturedStreams = {
  readonly stdout: CapturedStream;
  readonly stderr: CapturedStream;
};

type CommandChild = {
  readonly stdout: ReadableStream<Uint8Array>;
  readonly stderr: ReadableStream<Uint8Array>;
  readonly status: Promise<{ readonly code: number }>;
  kill(signal: 'SIGTERM' | 'SIGKILL'): void;
};

type StatusResult =
  | { readonly ok: true; readonly code: number }
  | { readonly ok: false; readonly error: unknown };

type StopReason = 'timedOut' | 'cancelled' | 'output-limit';

export async function runBudgetedCommand(input: {
  readonly label: string;
  readonly cmd: string;
  readonly args: readonly string[];
  readonly deadline: number;
  readonly policy: OcrPolicy;
  readonly command: CommandRunner;
  readonly signal?: AbortSignal;
  readonly binaryStdout?: { readonly maxBytes: number };
  readonly budgetName?: string;
}) {
  const { label, signal, policy } = input;
  const budgetName = input.budgetName ?? 'OCR';
  const budgetMs = policy.pdf.timeoutMs;
  const fail = (reason: string, substrate = false) => ({ ok: false as const, reason, substrate });
  const timeoutMs = input.deadline - Date.now();
  if (timeoutMs <= 0) {
    return fail(
      `${budgetName} command budget exceeded before ${label} could start (${budgetMs}ms).`,
    );
  }
  if (signal?.aborted) {
    return fail(`${budgetName} command was cancelled before ${label} could start.`);
  }

  const textLimit = label === 'tesseract' ? policy.pdf.maxChars : COMMAND_STDOUT_BYTES;
  let output: CommandOutput;
  try {
    output = await input.command({
      cmd: input.cmd,
      args: input.args,
      timeoutMs,
      maxStdoutBytes: input.binaryStdout?.maxBytes ?? textLimit,
      maxStderrBytes: COMMAND_STDERR_BYTES,
      binaryStdout: input.binaryStdout ? true : undefined,
      signal,
    });
  } catch (error) {
    if (signal?.aborted) return fail(`${label} command was cancelled.`);
    return fail(`${label} command runner failed: ${toErrorMessage(error)}`);
  }
  if (output.cancelled) return fail(`${label} command was cancelled.`);
  if (output.timedOut) {
    return fail(`${label} command exceeded ${budgetName} timeout budget (${budgetMs}ms).`);
  }
  const stderr = formatStderr(output.stderr);
  if (output.failedToStart) {
    return fail(
      `${label} command could not start: ${input.cmd}.${stderr} Install with: ${policy.installCommand.text}`,
      true,
    );
  }
  if (input.binaryStdout && output.stdoutTruncated) {
    return fail(`${label} exceeded the stdout limit (${input.binaryStdout.maxBytes} bytes).`);
  }
  if (input.binaryStdout && output.stdoutFailed) {
    return fail(`${label} could not deliver complete binary output.`);
  }
  if (output.code !== 0) {
    return fail(`${label} command failed with exit code ${output.code}.${stderr}`);
  }

  return { ok: true as const, output };
}

export async function runDenoCommand(input: CommandInput): Promise<CommandOutput> {
  if (input.signal?.aborted) return stoppedOutput(-1, emptyStreams(), 'cancelled');

  let child: Deno.ChildProcess;
  try {
    child = new Deno.Command(input.cmd, {
      args: [...input.args],
      stdin: 'null',
      stdout: 'piped',
      stderr: 'piped',
    }).spawn();
  } catch (error) {
    return failedToStartOutput(error, emptyStreams());
  }

  return await captureCommand(input, child);
}

/** Own the child and both output readers after spawn. */
export async function captureCommand(
  input: CommandInput,
  child: CommandChild,
): Promise<CommandOutput> {
  const stop = Promise.withResolvers<StopReason>();
  const stdout = child.stdout.getReader();
  const stderr = child.stderr.getReader();
  const out = readBounded(
    stdout,
    input.maxStdoutBytes,
    input.binaryStdout ? () => stop.resolve('output-limit') : undefined,
  );
  const err = readBounded(stderr, input.maxStderrBytes);
  const status = readStatus(child.status);
  // Exit alone does not establish EOF. Keep timeout and cancellation live until both pipes settle.
  const settled = Promise.all([status, out, err]);
  const timer = setTimeout(() => stop.resolve('timedOut'), input.timeoutMs);
  const cancel = () => stop.resolve('cancelled');
  input.signal?.addEventListener('abort', cancel, { once: true });
  if (input.signal?.aborted) cancel();

  try {
    const outcome = await Promise.race([settled, stop.promise]);
    if (typeof outcome !== 'string') {
      const [result, stdout, stderr] = outcome;
      return result.ok
        ? baseOutput(result.code, { stdout, stderr }, input.binaryStdout)
        : failedToStartOutput(result.error, { stdout, stderr }, input.binaryStdout);
    }

    const code = await terminate(child, status);
    // A descendant holding an inherited pipe must not keep a stopped command alive.
    await Promise.allSettled([stdout.cancel(), stderr.cancel()]);
    const [capturedOut, capturedErr] = await Promise.all([out, err]);
    const output = { stdout: capturedOut, stderr: capturedErr };
    if (outcome === 'output-limit') return baseOutput(code, output, true, false);
    return stoppedOutput(code, output, outcome, input.binaryStdout);
  } finally {
    clearTimeout(timer);
    input.signal?.removeEventListener('abort', cancel);
    stdout.releaseLock();
    stderr.releaseLock();
  }
}

async function readBounded(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  maxBytes: number,
  onOverflow?: () => void,
): Promise<CapturedStream> {
  const chunks: Uint8Array[] = [];
  let total = 0;
  let truncated = false;
  let failed: true | undefined;

  try {
    while (true) {
      const res = await reader.read();
      if (res.done) break;

      const chunk = res.value;
      const remaining = maxBytes - total;
      if (chunk.length > remaining) {
        truncated = true;
        if (onOverflow) {
          onOverflow();
          return { data: new Uint8Array(), truncated };
        }
      }
      if (remaining > 0 && chunk.length > 0) {
        const kept = chunk.length <= remaining ? chunk : chunk.slice(0, remaining);
        chunks.push(kept);
        total += kept.length;
      }
    }
  } catch {
    // Keep already captured text; incomplete binary output is never attached.
    failed = true;
  }

  return { data: concat(chunks, total), truncated, failed };
}

function concat(chunks: readonly Uint8Array[], total: number) {
  if (total === 0) return new Uint8Array();
  const output = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    output.set(chunk, offset);
    offset += chunk.length;
  }
  return output;
}

async function readStatus(status: CommandChild['status']): Promise<StatusResult> {
  try {
    return { ok: true, code: (await status).code };
  } catch (error) {
    return { ok: false, error };
  }
}

async function terminate(child: CommandChild, status: Promise<StatusResult>): Promise<number> {
  kill(child, 'SIGTERM');
  const grace = Promise.withResolvers<undefined>();
  const timer = setTimeout(() => grace.resolve(undefined), COMMAND_KILL_GRACE_MS);
  const afterTerm = await Promise.race([status, grace.promise]);
  clearTimeout(timer);
  if (afterTerm?.ok) return afterTerm.code;

  kill(child, 'SIGKILL');
  const final = await status;
  return final.ok ? final.code : -1;
}

function kill(child: CommandChild, signal: 'SIGTERM' | 'SIGKILL') {
  try {
    child.kill(signal);
  } catch {
    // The process may already have exited.
  }
}

function failedToStartOutput(
  error: unknown,
  streams: CapturedStreams,
  binary = false,
): CommandOutput {
  return {
    ...baseOutput(-1, streams, binary),
    stderr: toErrorMessage(error),
    failedToStart: true,
  };
}

function stoppedOutput(
  code: number,
  streams: CapturedStreams,
  flag: 'cancelled' | 'timedOut',
  binary = false,
): CommandOutput {
  const output = baseOutput(code, streams, binary, false);
  const base = {
    ...output,
    stderr: output.stderr || (flag === 'cancelled' ? 'command cancelled' : 'command timed out'),
  };
  return flag === 'cancelled' ? { ...base, cancelled: true } : { ...base, timedOut: true };
}

function baseOutput(
  code: number,
  streams: CapturedStreams,
  binaryStdout = false,
  complete = true,
): CommandOutput {
  const { stdout, stderr } = streams;
  const decoder = new TextDecoder();
  const attach = binaryStdout && complete && code === 0 && !stdout.truncated && !stdout.failed;
  return {
    code,
    stdout: binaryStdout ? '' : decoder.decode(stdout.data),
    ...(attach ? { stdoutBytes: stdout.data } : {}),
    ...(binaryStdout && stdout.failed ? { stdoutFailed: true } : {}),
    stderr: decoder.decode(stderr.data),
    stdoutTruncated: stdout.truncated || (!binaryStdout && stdout.failed === true),
    stderrTruncated: stderr.truncated,
  };
}

function emptyStreams(): CapturedStreams {
  return {
    stdout: { data: new Uint8Array(), truncated: false },
    stderr: { data: new Uint8Array(), truncated: false },
  };
}
