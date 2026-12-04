import { Is, Num, type t, Time } from '../common.ts';
import {
  asCommand,
  createFailureLedger,
  type FailureEvent,
  type FailureLedger,
  observeChildStatus,
  type OperationDeadline,
  operationDeadline,
  type OwnedChildStatusOperation,
  type OwnedChildStatusResult,
  settleOwnedStream,
  terminateOwnedChild,
} from '../u/u.ts';
import { writeStdin } from './u.capture.stdin.ts';

const DEFAULT_TERMINATION_GRACE = 1_000 as t.Msecs;
const STATUS_SETTLE_TIMEOUT = 5_000 as t.Msecs;
const STREAM_SETTLE_TIMEOUT = 5_000 as t.Msecs;

type CapturedStream = {
  readonly data: Uint8Array;
  readonly truncated: boolean;
};

type CapturedStreams = {
  readonly stdout: CapturedStream;
  readonly stderr: CapturedStream;
};

type CaptureStreamOperation = {
  readonly source: t.Process.StdStream;
  readonly stream: ReadableStream<Uint8Array>;
  readonly reader: ReadableStreamDefaultReader<Uint8Array>;
  readonly promise: Promise<CapturedStream>;
  readonly failed: boolean;
  snapshot(): CapturedStream;
};

type TerminalTrigger =
  | { readonly kind: 'status'; readonly result: OwnedChildStatusResult }
  | { readonly kind: 'stream' }
  | { readonly kind: 'pipes' }
  | { readonly kind: 'timeout' }
  | { readonly kind: 'cancelled' };

type CancellablePromise<T> = {
  readonly promise: Promise<T>;
  cancel(): void;
};

type SpawnChild = (config: t.Process.CaptureArgs) => Deno.ChildProcess;

export type CaptureDependencies = {
  readonly cleanupTimeout?: t.Msecs;
  readonly statusSettleTimeout?: t.Msecs;
  readonly streamTimeout?: t.Msecs;
};

const spawnChild: SpawnChild = (config) =>
  asCommand(
    {
      args: config.args,
      cmd: config.cmd,
      cwd: config.cwd,
      clearEnv: config.clearEnv,
      env: config.env,
    },
    { stdin: config.stdin ? 'piped' : 'null', stdout: 'piped', stderr: 'piped' },
  ).spawn();

/** Execute a no-shell argv command with bounded stdout/stderr capture. */
export const capture: t.Process.Lib['capture'] = (config) => captureWith(spawnChild, config);

/** Package-internal child seam for bounded capture failure proofs. */
export async function captureWith(
  spawn: SpawnChild,
  config: t.Process.CaptureArgs,
  deps: CaptureDependencies = {},
): Promise<t.Process.CaptureOutput> {
  const validated = validate(config);
  if (config.signal?.aborted) return cancelledOutput(null, [], emptyStreams());

  const bytes = snapshotInput(config.stdin);
  const stopOnOverflow = config.stdoutOverflow === 'stop';
  const joinPipes = bytes !== undefined || stopOnOverflow;
  let child: Deno.ChildProcess;
  try {
    child = spawn(config);
  } catch (error) {
    return failedToStartOutput(error, emptyStreams());
  }

  const status = observeChildStatus(child.status);
  const failures = createFailureLedger<t.Process.CaptureFailurePhase>();
  const failure = Promise.withResolvers<TerminalTrigger>();
  const stop = () => failure.resolve({ kind: 'stream' });
  let stdin: ReturnType<typeof writeStdin> | undefined;
  let stdout: CaptureStreamOperation | undefined;
  let stderr: CaptureStreamOperation | undefined;
  try {
    if (bytes) stdin = writeStdin(child.stdin, bytes, failures, stop);
    stdout = readBounded(
      'stdout',
      child.stdout,
      validated.maxStdoutBytes,
      failures,
      stop,
      stopOnOverflow,
    );
    stderr = readBounded('stderr', child.stderr, validated.maxStderrBytes, failures, stop);
  } catch (error) {
    failures.record('setup', error);
    stop();
  }

  const trigger = await waitForExit({
    status,
    failure: failure.promise,
    signal: config.signal,
    timeout: validated.executionTimeout,
    pipes: joinPipes ? Promise.all([stdin?.done, stdout?.promise, stderr?.promise]) : undefined,
    streamTimeout: deps.streamTimeout ?? STREAM_SETTLE_TIMEOUT,
  });
  if (trigger.kind === 'pipes') {
    failures.record('pipes:settle', new Error('Process.capture: timed out settling child pipes.'));
  }

  if (trigger.kind === 'status' && !trigger.result.ok) {
    failures.record('status', trigger.result.error);
  }

  const deadline = captureDeadline(validated.terminationGrace, deps.cleanupTimeout);
  const interrupted = trigger.kind !== 'status' || !trigger.result.ok || failures.hasFailures;
  const inputSettlement = stdin?.settle(
    interrupted,
    deadline,
    deps.streamTimeout ?? STREAM_SETTLE_TIMEOUT,
  );
  const termination = interrupted && !status.current?.ok
    ? await terminateForCapture(
      child,
      status,
      failures,
      deadline,
      validated.terminationGrace,
      deps.statusSettleTimeout,
    )
    : undefined;

  const terminalStatus = termination?.status ?? status.current;
  const drain = terminalStatus?.ok === true && !(joinPipes && interrupted);
  const settle = (op?: CaptureStreamOperation) =>
    op ? settleCapturedStream(op, failures, deadline, deps.streamTimeout, drain) : emptyStream();
  const captured = { stdout: await settle(stdout), stderr: await settle(stderr) };
  await inputSettlement;

  const signal = statusOrNull(terminalStatus)?.signal;
  if (signal && termination?.actions.some((action) => action.ok && action.signal === signal)) {
    stdin?.discardTerminationEffects();
  }

  if (failures.hasFailures) {
    const records = failures.records();
    return failedOutput(
      statusOrNull(terminalStatus),
      termination?.actions ?? [],
      failureReason(trigger),
      termination?.forceTimedOut ?? false,
      records,
      failures.toError(
        'Process.capture: child execution or cleanup failed.',
        'CaptureFailureError',
      ),
      captured,
    );
  }

  if (trigger.kind === 'status' && trigger.result.ok) {
    return exitedOutput(trigger.result.status, captured);
  }
  if (trigger.kind === 'timeout') {
    return timedOutOutput(
      statusOrNull(terminalStatus),
      termination?.actions ?? [],
      captured,
    );
  }
  if (trigger.kind === 'cancelled') {
    return cancelledOutput(
      statusOrNull(terminalStatus),
      termination?.actions ?? [],
      captured,
    );
  }

  throw new Error(`Process.capture: terminal failure was not preserved: ${trigger.kind}.`);
}

/**
 * Helpers:
 */
async function waitForExit(input: {
  status: OwnedChildStatusOperation;
  failure: Promise<TerminalTrigger>;
  signal?: AbortSignal;
  timeout?: t.Msecs;
  pipes?: Promise<unknown>;
  streamTimeout: t.Msecs;
}): Promise<TerminalTrigger> {
  const execution = input.timeout === undefined
    ? undefined
    : timeout(input.timeout, { kind: 'timeout' });
  const signal = input.signal ? abort(input.signal) : undefined;
  const stops = [input.failure];
  if (execution) stops.push(execution.promise);
  if (signal) stops.push(signal.promise);
  let tail: CancellablePromise<TerminalTrigger> | undefined;
  try {
    const trigger = await Promise.race([...stops, childExit(input.status)]);
    if (trigger.kind !== 'status' || !trigger.result.ok || !input.pipes) return trigger;
    // Without a caller deadline a descendant can hold the pipes open indefinitely.
    if (!execution) {
      tail = timeout(input.streamTimeout, { kind: 'pipes' });
      stops.push(tail.promise);
    }
    return await Promise.race([...stops, afterPipes(input.pipes, trigger)]);
  } finally {
    execution?.cancel();
    signal?.cancel();
    tail?.cancel();
  }
}

async function childExit(status: OwnedChildStatusOperation): Promise<TerminalTrigger> {
  return { kind: 'status', result: await status.promise };
}

async function afterPipes(pipes: Promise<unknown>, trigger: TerminalTrigger) {
  await pipes;
  return trigger;
}

function snapshotInput(stdin: t.Process.CaptureArgs['stdin']) {
  if (stdin === undefined) return;
  const { bytes, maxBytes } = stdin;
  const cap = byteCap('stdin.maxBytes', maxBytes);
  if (!Is.uint8Array(bytes)) throw new Error('Process.capture: stdin.bytes must be a Uint8Array.');
  const size = bytes.byteLength;
  if (size > cap) throw new Error(`Process.capture: stdin exceeds ${cap} bytes.`);
  const owned = new Uint8Array(size);
  owned.set(bytes);
  return owned;
}

function validate(input: t.Process.CaptureArgs) {
  const policy = input.stdoutOverflow;
  if (policy !== undefined && policy !== 'truncate' && policy !== 'stop') {
    throw new Error('Process.capture: invalid stdoutOverflow.');
  }
  if (!Is.array<string>(input.args) || !input.args.every(Is.str)) {
    throw new Error('Process.capture: args must be a string array.');
  }
  if (input.cmd !== undefined && (!Is.str(input.cmd) || input.cmd.trim().length === 0)) {
    throw new Error(`Process.capture: invalid cmd: ${String(input.cmd)}.`);
  }

  return {
    maxStdoutBytes: byteCap('maxStdoutBytes', input.maxStdoutBytes),
    maxStderrBytes: byteCap('maxStderrBytes', input.maxStderrBytes),
    executionTimeout: input.executionTimeout === undefined
      ? undefined
      : msecs('executionTimeout', input.executionTimeout),
    terminationGrace: input.terminationGrace === undefined
      ? DEFAULT_TERMINATION_GRACE
      : msecs('terminationGrace', input.terminationGrace),
  } as const;
}

function byteCap(label: string, input: number) {
  if (!Is.num(input) || !Num.Is.safeInt(input) || input < 0) {
    throw new Error(`Process.capture: invalid ${label}: ${String(input)}.`);
  }
  return input;
}

function msecs(label: string, input: t.Msecs) {
  if (
    !Is.num(input) ||
    !Num.Is.safeInt(input) ||
    input < 0 ||
    input > Time.Delay.MAX
  ) {
    throw new Error(`Process.capture: invalid ${label}: ${String(input)}.`);
  }
  return input;
}

function captureDeadline(terminationGrace: t.Msecs, input?: t.Msecs) {
  const cleanupTail = STATUS_SETTLE_TIMEOUT + STREAM_SETTLE_TIMEOUT * 2;
  const fallback = Num.clamp(0, Num.MAX_INT, terminationGrace + cleanupTail) as t.Msecs;
  const timeout = input === undefined ? fallback : msecs('cleanupTimeout', input);
  return operationDeadline(timeout);
}

function readBounded(
  source: t.Process.StdStream,
  stream: ReadableStream<Uint8Array>,
  maxBytes: number,
  failures: FailureLedger<t.Process.CaptureFailurePhase>,
  onFailure: () => void,
  stopOnOverflow = false,
): CaptureStreamOperation {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  let truncated = false;
  let failed = false;

  const snapshot = (): CapturedStream => ({ data: concat(chunks, total), truncated });
  const report = (phase: t.Process.CaptureFailurePhase, error: unknown) => {
    failed = true;
    failures.record(phase, error);
    onFailure();
  };
  const promise = (async () => {
    try {
      while (true) {
        const res = await reader.read();
        if (res.done) break;

        const chunk = res.value;
        if (total < maxBytes) {
          const remaining = maxBytes - total;
          if (chunk.length <= remaining) {
            chunks.push(chunk);
            total += chunk.length;
          } else {
            chunks.push(chunk.slice(0, remaining));
            total = maxBytes;
            truncated = true;
          }
        } else if (chunk.length > 0) {
          truncated = true;
        }
        if (truncated && stopOnOverflow) {
          report(
            'stdout:overflow',
            new Error(`Process.capture: stdout exceeds ${maxBytes} bytes.`),
          );
          break;
        }
      }
    } catch (error) {
      report(`${source}:read`, error);
    } finally {
      try {
        reader.releaseLock();
      } catch (error) {
        report(`${source}:release`, error);
      }
    }
    return snapshot();
  })();

  return {
    source,
    stream,
    reader,
    promise,
    get failed() {
      return failed;
    },
    snapshot,
  };
}

async function settleCapturedStream(
  operation: CaptureStreamOperation,
  failures: FailureLedger<t.Process.CaptureFailurePhase>,
  deadline: OperationDeadline,
  timeoutMs: t.Msecs | undefined,
  drain: boolean,
): Promise<CapturedStream> {
  const { source, stream, reader } = operation;
  const settlement = await settleOwnedStream({
    stream,
    reader,
    operation: operation.promise,
    drain,
    deadline,
    timeout: timeoutMs ?? STREAM_SETTLE_TIMEOUT,
    observe: () => !operation.failed,
    report(phase, error) {
      failures.record(`${source}:${phase}`, error);
    },
    timeoutError(phase) {
      const action = phase === 'cancel' ? 'cancelling' : 'settling';
      return new Error(`Process.capture: timed out ${action} ${source}.`);
    },
  });
  return settlement.settled ? settlement.value : operation.snapshot();
}

async function terminateForCapture(
  child: Deno.ChildProcess,
  status: OwnedChildStatusOperation,
  failures: FailureLedger<t.Process.CaptureFailurePhase>,
  deadline: OperationDeadline,
  terminationGrace: t.Msecs,
  settleTimeout = STATUS_SETTLE_TIMEOUT,
) {
  const events: FailureEvent<t.Process.CaptureFailurePhase>[] = [];
  try {
    const result = await terminateOwnedChild(child, status, {
      deadline,
      graceTimeout: terminationGrace,
      settleTimeout,
      onFailure(failure) {
        events.push(failures.record(failure.phase, failure.error));
      },
    });
    // Signal-attempt errors are provisional while owned status remains live. If status settles
    // anyway, discard only those exact events and preserve concurrent stream observations.
    if (result.status?.ok) failures.discard(events);
    return result;
  } catch (error) {
    failures.record('termination', error);
  }
}

function timeout(ms: t.Msecs, trigger: TerminalTrigger): CancellablePromise<TerminalTrigger> {
  const delay = Time.delay(ms);
  return { promise: delay.then(() => trigger), cancel: () => delay.cancel() };
}

function abort(signal: AbortSignal): CancellablePromise<TerminalTrigger> {
  let fired = false;
  let cleanup: (() => void) | undefined;

  return {
    promise: new Promise<TerminalTrigger>((resolve) => {
      const onAbort = () => {
        if (fired) return;
        fired = true;
        resolve({ kind: 'cancelled' });
      };
      cleanup = () => signal.removeEventListener('abort', onAbort);

      if (signal.aborted) onAbort();
      else signal.addEventListener('abort', onAbort, { once: true });
    }),
    cancel() {
      cleanup?.();
    },
  };
}

function statusOrNull(result?: OwnedChildStatusResult) {
  return result?.ok ? result.status : null;
}

function failureReason(
  trigger: TerminalTrigger,
): t.Process.CaptureFailedOutput['termination']['reason'] {
  if (trigger.kind === 'timeout') return 'timeout';
  if (trigger.kind === 'cancelled') return 'cancelled';
  return 'failure';
}

function exitedOutput(
  status: Deno.CommandStatus,
  streams: CapturedStreams,
): t.Process.CaptureExitedOutput {
  return {
    ...baseOutput(streams, status.success),
    outcome: 'exited',
    status,
    code: status.code,
    success: status.success,
    signal: status.signal ?? null,
    termination: { reason: null, actions: [] },
  };
}

function timedOutOutput(
  status: Deno.CommandStatus | null,
  actions: readonly t.Process.Terminate.Action[],
  streams: CapturedStreams,
): t.Process.CaptureTimedOutOutput {
  return {
    ...baseOutput(streams, false),
    outcome: 'timed-out',
    status,
    code: status?.code ?? null,
    success: false,
    signal: status?.signal ?? null,
    termination: { reason: 'timeout', actions },
  };
}

function cancelledOutput(
  status: Deno.CommandStatus | null,
  actions: readonly t.Process.Terminate.Action[],
  streams: CapturedStreams,
): t.Process.CaptureCancelledOutput {
  return {
    ...baseOutput(streams, false),
    outcome: 'cancelled',
    status,
    code: status?.code ?? null,
    success: false,
    signal: status?.signal ?? null,
    termination: { reason: 'cancelled', actions },
  };
}

function failedOutput(
  status: Deno.CommandStatus | null,
  actions: readonly t.Process.Terminate.Action[],
  reason: t.Process.CaptureFailedOutput['termination']['reason'],
  forceTimedOut: boolean,
  failures: readonly t.Process.CaptureFailure[],
  error: unknown,
  streams: CapturedStreams,
): t.Process.CaptureFailedOutput {
  return {
    ...baseOutput(streams, false),
    outcome: 'failed',
    status,
    code: status?.code ?? null,
    success: false,
    signal: status?.signal ?? null,
    termination: { reason, actions, forceTimedOut },
    failures,
    error,
  };
}

function failedToStartOutput(
  error: unknown,
  streams: CapturedStreams,
): t.Process.CaptureFailedToStartOutput {
  return {
    ...baseOutput(streams, false),
    outcome: 'failed-to-start',
    status: null,
    code: null,
    success: false,
    signal: null,
    termination: { reason: null, actions: [] },
    error,
  };
}

function baseOutput(streams: CapturedStreams, success: boolean): t.Process.CaptureBaseOutput {
  const { stdout, stderr } = streams;
  let stdoutText: string | undefined;
  let stderrText: string | undefined;
  const decoder = new TextDecoder();

  const output: t.Process.CaptureBaseOutput = {
    stdout: stdout.data,
    stderr: stderr.data,
    text: {
      get stdout() {
        return stdoutText ?? (stdoutText = decoder.decode(stdout.data));
      },
      get stderr() {
        return stderrText ?? (stderrText = decoder.decode(stderr.data));
      },
    },
    stdoutTruncated: stdout.truncated,
    stderrTruncated: stderr.truncated,
    toString() {
      return success ? output.text.stdout : output.text.stderr;
    },
  };
  return output;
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

function emptyStream(): CapturedStream {
  return { data: new Uint8Array(), truncated: false };
}

function emptyStreams(): CapturedStreams {
  return { stdout: emptyStream(), stderr: emptyStream() };
}
