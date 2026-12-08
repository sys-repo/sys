import type { t } from '../common.ts';
import type { WrangleLib } from './u.Wrangle.ts';

type O = Record<string, unknown>;

/**
 * Root API to the UI Spec Runner system.
 */
export type SpecLib = {
  Wrangle: WrangleLib;
  describe: t.TestSuiteDescribe;
  /** Create an inert, factory-local owner for specimen attachments. */
  attachments(options?: SpecAttachmentsOptions): SpecAttachments;
  ctx(e: t.TestHandlerArgs | t.DevCtx): t.DevCtx;
  once(e: t.DevCtxInput, fn: (ctx: t.DevCtx) => any | Promise<any>): Promise<t.DevCtx>;
};

/** Policy supplied by one suite/debug factory; no acquisition occurs until attach. */
export type SpecAttachmentsOptions = {
  /** One effect from first live attachment to last detach; not a storage/durability protocol. */
  readonly shared?: t.SignalEffectFn;
};

/** Factory-local ownership; contexts and other factories remain independent. */
export type SpecAttachments = {
  /**
   * Replace this owner's attachment to `ctx`. If `ctx.is.attachable` is not true, return a
   * retired handle without acquiring resources or replacing the current attachment.
   *
   * **Setup.** Reentering this owner during shared effect acquisition throws before acquisition.
   * If setup throws, retire the candidate and rethrow the original value even if cleanup fails.
   * Subject writes already made are not rolled back.
   *
   * **Retirement.** Reset or context disposal retires the attachment. Unsubscribe first, dispose
   * local effects, dispose shared effects on last detach, then notify completion. Each step is
   * attempted even if an earlier step throws. External disposal follows the context's disposal
   * notification, not upstream teardown; notifications are not replayed.
   *
   * Retirement does not cancel running callbacks or async work. Later reactive errors do not
   * retire the attachment; dependency cleanup for a failed effect run remains Signal's responsibility.
   */
  attach<T extends O = O>(ctx: t.DevCtx, args: SpecAttachmentArgs<T>): t.Lifecycle;
};

/** Subject configuration precedes ordered initial effect registration, not later reruns or paint. */
export type SpecAttachmentArgs<T extends O = O> = {
  readonly subject?: SpecAttachmentSubject<T>;
  /** Cleanup must be synchronous; the existing void-return type cannot enforce this. */
  readonly effects?: readonly t.SignalEffectFn[];
};

/**
 * Existing subject operations, with retirement checked between setters and no layout defaults.
 * Absent size performs no write; explicit undefined uses the existing size setter's clear.
 */
export type SpecAttachmentSubject<T extends O = O> =
  & {
    /** Register without invoking/awaiting the renderer. Undefined is not a renderer-clear operation. */
    readonly render: t.DevRenderer<T>;
    /** Absence leaves display unchanged; explicit undefined uses the existing setter's clear. */
    readonly display?: t.DevPropDisplay;
  }
  & (
    | { readonly size?: t.DevSubjectSize; readonly margin?: never }
    | { readonly size: t.DevFillMode; readonly margin?: t.CssMarginInput }
  );
