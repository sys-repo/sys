import { DomMock, Schedule } from './common.ts';

/**
 * Server-side Testing Library helpers.
 *
 * Goal:
 * - Ensure HappyDOM is polyfilled *before* @testing-library/react is imported,
 *   because newer React/ReactDOM/scheduler may touch `window` at import-time.
 *
 * Shape:
 * - Preserve the upstream signatures of renderHook, act, and within.
 */
if (!DomMock.isPolyfilled) {
  DomMock.polyfill();

  /**
   * IMPORTANT:
   * HappyDOM's AsyncTaskManager schedules internal timers during polyfill/import-time.
   * Deno will fail a test if a timer started "before the test" completes "during the test".
   *
   * Drain the async tail here so HappyDOM's initial timers complete before any test runs.
   */
  await settleAsyncTail();
}

/**
 * JSR slow-types:
 * - All public API symbols must have explicit types.
 * - This includes the top-level `TL` binding created via top-level await.
 */
type TLModule = typeof import('@testing-library/react');

// Top-level await keeps the exported API sync (no Promise-returning renderHook).
const TL: TLModule = await import('@testing-library/react');

/** Server-safe Testing Library renderHook export after DOM polyfill setup. */
export const renderHook: TLModule['renderHook'] = TL.renderHook;
/** Server-safe Testing Library act export after DOM polyfill setup. */
export const act: TLModule['act'] = TL.act;
/**
 * Bind Testing Library queries to the supplied DOM element.
 */
export const within: TLModule['within'] = TL.within;

export type RenderHook = TLModule['renderHook'];
export type Act = TLModule['act'];

async function settleAsyncTail() {
  await Schedule.micro();
  await Schedule.macro();
  await Schedule.raf();
  await Schedule.macro();
}
