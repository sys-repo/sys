import type { t } from './common.ts';

/**
 * Copy controls and feedback for caller-owned clipboard writes.
 */
export declare namespace CopyButton {
  /** Copy controls, decorative glyph, and opt-in action owner. */
  export type Lib = {
    readonly UI: t.FC<Props>;
    readonly Confirmed: t.FC<ConfirmedProps>;
    readonly Glyph: t.FC<GlyphProps>;
    readonly useAction: UseAction;
  };

  /** Decorative Copy icon or success tick; does not activate or announce. */
  export type GlyphProps = {
    /** Square SVG viewport in CSS pixels. @default 16 */
    size?: t.Pixels;
    /** Optional presentation supplied by the action owner. */
    status?: Status;
  };

  /** A Copy control with caller-owned writes and a live region only when status is supplied. */
  export type Props =
    & Pick<
      t.Button.Props,
      'aria-label' | 'tooltip' | 'tabIndex' | 'enabled' | 'debug' | 'theme' | 'style'
    >
    & GlyphProps
    & {
      /** Without a handler, the control is disabled. Plain callers own failure handling. */
      onCopy?: OnCopy;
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
