import type { t } from './common.ts';

/**
 * Icon-only actions for a caller-owned clipboard write.
 */
export declare namespace CopyButton {
  /** Copy control and its opt-in confirmation surfaces. */
  export type Lib = {
    readonly UI: t.FC<Props>;
    readonly Confirmed: t.FC<ConfirmedProps>;
    readonly useAction: UseAction;
  };

  /** A Copy control that does not own a write attempt or its status. */
  export type Props =
    & Pick<t.Button.Props, 'aria-label' | 'tooltip' | 'enabled' | 'debug' | 'theme' | 'style'>
    & {
      /** Square SVG viewport in CSS pixels. Does not set the hit area. @default 16 */
      size?: t.Pixels;
      /** Without a handler, the control is disabled. Plain callers own failure handling. */
      onCopy?: OnCopy;
      /** Optional presentation from an external action owner. Omit for no live region. */
      status?: Status;
    };

  /** One control owns its status; key it by occurrence when reusing a slot. */
  export type ConfirmedProps = Omit<Props, 'status'>;

  /** Write supplied by the caller. For confirmation, resolve on success and reject on failure. */
  export type OnCopy = () => Promise<void>;

  /** Idle presentation or a settled attempt; the id distinguishes repeated announcements. */
  export type Status =
    | { readonly kind: 'idle' }
    | { readonly kind: 'copied' | 'failed'; readonly id: number };

  /** Own confirmation for one action. Key the hook owner by occurrence when reusing a slot. */
  export type UseAction = (write?: OnCopy) => Action;

  /** A single attempt owner shared by one or more triggers. */
  export type Action = {
    /** Joins any pending attempt; fulfillment means handled, not necessarily copied. */
    readonly activate: () => Promise<void>;
    readonly status: Status;
  };
}
