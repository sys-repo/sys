import type { t } from './common.ts';

/**
 * A twisty whose expanded state is set by the caller.
 */
export declare namespace DisclosureButton {
  export type Lib = { readonly UI: t.FC<Props> };
  export type Props =
    & Pick<t.Button.Props, 'aria-controls' | 'tooltip' | 'enabled' | 'debug' | 'theme' | 'style'>
    & {
      /** Accessible name identifying the content this button controls. */
      'aria-label': string;
      /** Whether the associated content is expanded. */
      expanded: boolean;
      /** Square SVG viewport in CSS pixels, not the hit area. @default 22 */
      size?: t.Pixels;
      /** Chevron rotation in milliseconds. Instant at 0 or with reduced motion. @default 200 */
      duration?: t.Msecs;
      /** Request the inverse of `expanded`. The caller decides whether to apply it. */
      onToggle: Toggle.Handler;
    };

  /**
   * Request to expand or collapse the associated content.
   */
  export namespace Toggle {
    export type Handler = (e: Args) => void;
    export type Args = { readonly next: boolean };
  }
}
