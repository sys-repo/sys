import type { t } from './common.ts';

/**
 * Bullet mark.
 */
export declare namespace Bullet {
  export type Lib = { readonly UI: t.FC<Props> };

  export type Props = {
    dot?: Dot.Props;
    /** Decorative ring around the dot. Omit for a plain dot. */
    halo?: Halo.Props;
    theme?: t.CommonTheme;
    style?: t.Style.Input;
  };

  /**
   * Geometry and paint of the center mark.
   */
  export namespace Dot {
    export type Props = {
      /** Natural diameter in CSS pixels; defaults to 8. Only a reserved halo fixes the center size. */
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
   * A reserved halo keeps its outside diameter on both axes; a larger root centers the drawing
   * without resizing it. The caller owns any accessible activity status.
   */
  export namespace Halo {
    export type Props = {
      /** Full track, with an activity arc in spin mode. Under reduced motion the arc does not rotate. */
      mode: 'ring' | 'spin';
      /** Defaults to reserve. Overlay leaves the dot's layout unchanged; the host provides clearance. */
      layout?: 'reserve' | 'overlay';
      /** 'thin' caps track and arc strokes at 2 CSS px. Omit for a stroke based on dot diameter. */
      weight?: 'thin';
      /** Distance in CSS pixels from the dot’s outer edge to the ring’s inner edge. Defaults by dot diameter. */
      gap?: t.Pixels;
      /** Paint the full track. Omit for a subdued theme foreground. */
      trackColor?: t.Color.AlphaInput;
    };
  }
}
