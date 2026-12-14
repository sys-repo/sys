import { capture } from './common.ts';
import type { CommandInput, CommandOutput, CommandRunner, OcrPolicy } from './t.ts';
import { formatStderr, toErrorMessage } from './u.result.ts';

const COMMAND_BYTES = 64_000;
export const SOURCE_BYTES = 64 * 1024 * 1024;

export async function runBudgetedCommand(input: {
  readonly label: string;
  readonly cmd: string;
  readonly args: readonly string[];
  readonly deadline: number;
  readonly policy: OcrPolicy;
  readonly command: CommandRunner;
  readonly signal?: AbortSignal;
  readonly stdin?: Uint8Array;
  readonly binaryStdout?: { readonly maxBytes: number };
  readonly budgetName?: string;
}) {
  const { label, signal, policy } = input;
  const budgetName = input.budgetName ?? 'OCR';
  const budgetMs = policy.pdf.timeoutMs;
  const fail = (reason: string, substrate = false) => ({ ok: false as const, reason, substrate });
  const timeoutMs = input.deadline - Date.now();
  if (timeoutMs <= 0) {
    return fail(`${budgetName} command budget exceeded before ${label} could start (${budgetMs}ms).`);
  }
  if (signal?.aborted) return fail(`${budgetName} command was cancelled before ${label} could start.`);
  let output: CommandOutput;
  try {
    output = await input.command({
      cmd: input.cmd,
      args: input.args,
      timeoutMs,
      maxStdoutBytes: input.binaryStdout?.maxBytes ?? (label === 'tesseract' ? policy.pdf.maxChars : COMMAND_BYTES),
      maxStderrBytes: COMMAND_BYTES,
      binaryStdout: input.binaryStdout ? true : undefined,
      ...(input.stdin ? { stdin: input.stdin } : {}),
      signal,
    });
  } catch (error) {
    return fail(`${label} command runner failed: ${toErrorMessage(error)}`);
  }
  const stderr = formatStderr(output.stderr);
  const detail = stderr + (output.captureFailure ? ` Capture: ${output.captureFailure}` : '');
  if (output.timedOut) {
    return fail(`${label} command exceeded ${budgetName} timeout budget (${budgetMs}ms).${detail}`);
  }
  if (output.cancelled) return fail(`${label} command was cancelled.${detail}`);
  if (output.failedToStart) {
    return fail(`${label} command could not start: ${input.cmd}.${stderr} Install with: ${policy.installCommand.text}`, true);
  }
  if (input.binaryStdout && output.stdoutTruncated) {
    return fail(`${label} exceeded the stdout limit (${input.binaryStdout.maxBytes} bytes).${detail}`);
  }
  if (input.binaryStdout && output.stdoutFailed) {
    return fail(`${label} could not deliver complete binary output.${detail}`);
  }
  if (output.captureFailure) return fail(`${label} command capture failed.${detail}`);
  if (output.code !== 0) return fail(`${label} command failed with exit code ${output.code}.${stderr}`);
  if (signal?.aborted) return fail(`${label} command was cancelled.`);
  return { ok: true as const, output };
}

/** Process owns the child and pipes. Even an empty input requests EOF and deadline-bound settlement. */
export async function runDenoCommand(input: CommandInput): Promise<CommandOutput> {
  const output = await capture({
    cmd: input.cmd,
    args: [...input.args],
    stdin: { bytes: input.stdin ?? new Uint8Array(), maxBytes: SOURCE_BYTES },
    stdoutOverflow: input.binaryStdout ? 'stop' : 'truncate',
    maxStdoutBytes: input.maxStdoutBytes,
    maxStderrBytes: input.maxStderrBytes,
    executionTimeout: input.timeoutMs,
    signal: input.signal,
  });
  return captureOutput(input, output);
}

export function captureOutput(input: CommandInput, out: Awaited<ReturnType<typeof capture>>): CommandOutput {
  const partial = out.outcome === 'failed' && out.code === 0 && out.failures.length > 0 &&
    out.termination.reason === 'failure' && out.failures.every((f) => f.phases.every((p) => p === 'stdout:read'));
  const failed = out.outcome === 'failed';
  const diagnostics: string[] = [];
  if (failed && (!partial || input.binaryStdout)) {
    for (const { phases, error } of out.failures) {
      diagnostics.push(`${phases.join(', ')}: ${toErrorMessage(error)}`);
    }
    if (out.termination.forceTimedOut) diagnostics.push('forced termination did not settle');
    if (!diagnostics.length) diagnostics.push(toErrorMessage(out.error));
  }
  return {
    code: out.code ?? -1,
    stdout: input.binaryStdout ? '' : out.text.stdout,
    stderr: out.text.stderr || (out.outcome === 'failed-to-start' ? toErrorMessage(out.error) : ''),
    stdoutTruncated: out.stdoutTruncated || (!input.binaryStdout && partial),
    stderrTruncated: out.stderrTruncated,
    ...(out.termination.reason === 'timeout' ? { timedOut: true } : {}),
    ...(out.termination.reason === 'cancelled' ? { cancelled: true } : {}),
    ...(diagnostics.length ? { captureFailure: diagnostics.join('; ') } : {}),
    ...(out.outcome === 'failed-to-start' ? { failedToStart: true } : {}),
    ...(input.binaryStdout && failed && out.failures.some((f) => f.phases.includes('stdout:read')) ? { stdoutFailed: true } : {}),
    ...(input.binaryStdout && out.success && !out.stdoutTruncated ? { stdoutBytes: out.stdout } : {}),
  };
}
