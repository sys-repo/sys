import type { t } from './common.ts';

/**
 * Icon-only feedback for a caller-owned clipboard write.
 */
export declare namespace CopyButton {
  export type Lib = { readonly UI: t.FC<Props> };

  /** Ignores activation while a write is pending. Key by occurrence when reusing a slot. */
  export type Props =
    & Pick<t.Button.Props, 'aria-label' | 'tooltip' | 'enabled' | 'debug' | 'theme' | 'style'>
    & {
      /** Square SVG viewport in CSS pixels. Does not set the hit area. @default 16 */
      size?: t.Pixels;
      /** Without a write handler, the control is disabled. */
      onCopy?: OnCopy;
    };

  /** Resolve after the write succeeds; throw or reject on failure. */
  export type OnCopy = (event: t.ReactMouseEvent) => Promise<void>;
}
