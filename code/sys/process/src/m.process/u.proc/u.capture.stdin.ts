import { Err, type t } from '../common.ts';
import {
  captureOperation,
  type FailureEvent,
  type FailureLedger,
  type OperationDeadline,
} from '../u/u.ts';
import { withinDeadline } from '../u/u.operation.ts';

/** Own the writer until transfer or bounded cleanup completes. No caller-owned stream escapes. */
export function writeStdin(
  stream: WritableStream<Uint8Array>,
  bytes: Uint8Array,
  failures: FailureLedger<t.Process.CaptureFailurePhase>,
  onFailure: () => void,
) {
  const writer = stream.getWriter();
  const stopReason = new Error('Process.capture: stdin interrupted.');
  const brokenPipes: FailureEvent<t.Process.CaptureFailurePhase>[] = [];
  let interrupted = false;
  let closed = false;
  const done = transfer();

  function report(phase: 'stdin:write' | 'stdin:close' | 'stdin:abort', error: unknown) {
    if (error === stopReason) return;
    const event = failures.record(phase, error);
    // A broken pipe during cleanup is provisional until owned termination is confirmed.
    if (interrupted && Err.Is.error(error) && error.name === 'BrokenPipe') brokenPipes.push(event);
  }

  async function transfer() {
    let phase: 'stdin:write' | 'stdin:close' = 'stdin:write';
    try {
      if (bytes.length) await writer.write(bytes);
      if (interrupted) return;
      phase = 'stdin:close';
      await writer.close();
      closed = true;
    } catch (error) {
      report(phase, error);
      if (!interrupted) onFailure();
    }
  }

  return {
    done,
    discardTerminationEffects() {
      failures.discard(brokenPipes);
    },
    async settle(stop: boolean, deadline: OperationDeadline, timeout: t.Msecs) {
      interrupted = stop;
      const abort = stop && !closed ? captureOperation(() => writer.abort(stopReason)) : undefined;
      const result = await withinDeadline(Promise.all([done, abort]), deadline.remaining(timeout));
      if (result.kind === 'timeout') {
        failures.record('stdin:settle', new Error('Process.capture: timed out settling stdin.'));
      } else {
        const [, aborted] = result.value;
        if (aborted && !aborted.ok) report('stdin:abort', aborted.error);
      }
      try {
        writer.releaseLock();
      } catch (error) {
        failures.record('stdin:release', error);
      }
    },
  };
}
