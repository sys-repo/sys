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
    /** Defaults to spin unless `arc` is false. When set, overrides `arc`. */
    mode?: Mode;
    /** Legacy fallback: false shows only the track; true or omitted shows the arc. */
    arc?: boolean;
    /** CSS arc color, used only in spin mode; defaults to the foreground. */
    arcColor?: string;
    /** CSS track color; defaults to full foreground in pulse and subdued foreground otherwise. */
    trackColor?: string;
    /** Foreground source; omit to inherit the host's text color. */
    theme?: t.CommonTheme;
    /** Overrides the root style. */
    style?: t.Style.Input;
  };

  /** Static track, rotating arc, or pulsing track. Reduced motion keeps the indicator still. */
  export type Mode = 'ring' | 'spin' | 'pulse';
}
