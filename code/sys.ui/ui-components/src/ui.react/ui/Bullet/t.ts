import type { t } from './common.ts';

/**
 * Bullet mark.
 */
export declare namespace Bullet {
  export type Lib = { readonly UI: t.FC<Props> };

  export type Props = {
    dot?: Dot.Props;
    /** Decorative ring around the dot. Omit to keep the dot-only footprint. */
    halo?: Halo.Props;
    theme?: t.CommonTheme;
    style?: t.Style.Input;
  };

  /**
   * Geometry and paint of the center mark.
   */
  export namespace Dot {
    export type Props = {
      /** Natural diameter in CSS pixels; defaults to 8. Without a halo the dot fills the root. */
      diameter?: t.Pixels;
      /** Center paint over the theme background. Omit for the theme background itself. */
      fill?: t.Color.AlphaInput;
      /** Opacity of the 1px theme-foreground border (Light: 0.16; Dark: 0.22). */
      borderOpacity?: t.Percent;
      /** Background-color transition in milliseconds; omitted or zero means none. */
      colorTransition?: t.Msecs;
    };
  }

  /**
   * The halo reserves its outside diameter on both axes. A larger root centers the drawing
   * without resizing it. The caller owns any accessible activity status.
   */
  export namespace Halo {
    export type Props = {
      /** Full track, with an activity arc in spin mode. The arc stays visible under reduced motion. */
      mode: 'ring' | 'spin';
      /** Radial clearance in CSS pixels. Omit for a size-based gap (4px on the default dot). */
      gap?: t.Pixels;
      /** Paint the full track. Omit for a subdued theme foreground. */
      trackColor?: t.Color.AlphaInput;
    };
  }
}
