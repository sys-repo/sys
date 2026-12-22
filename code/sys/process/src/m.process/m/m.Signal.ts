import type { t } from './common.ts';
import { signalOn } from '../u/u.signal.ts';

/** Child stdout readiness token, also exposed through the legacy `Signal.ready` alias. */
export const readyToken = 'PROCESS_READY';

/**
 * Subscribe to OS signals in the current process.
 */
export const Signal: t.Process.Signal.Lib = Object.freeze({
  on: signalOn,
  ready: readyToken,
});
