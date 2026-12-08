import type { t } from './common.ts';

/**
 * Ring indicator for indeterminate activity.
 */
export declare namespace RingSpinner {
  export type Lib = { readonly UI: t.FC<Props> };

  /** Decorative indicator; the host provides any accessible activity status. */
  export type Props = {
    /** Outside painted diameter and natural square footprint in CSS pixels (default: 22). */
    diameter?: t.Pixels;
    /**
     * Inward radial width of both strokes in CSS pixels, up to half the diameter.
     * The opening is `diameter - 2 * thickness`. When omitted, the stroke auto-scales.
     */
    thickness?: t.Pixels;
    /** Show the activity arc (default: true). It stays visible under reduced motion. */
    arc?: boolean;
    /** CSS arc color; defaults to the foreground. */
    arcColor?: string;
    /** CSS track color; defaults to a subdued foreground, independent of `arcColor`. */
    trackColor?: string;
    /** Foreground source; omit to inherit the host's text color. */
    theme?: t.CommonTheme;
    /** Overrides the root style. */
    style?: t.Style.Input;
  };
}
