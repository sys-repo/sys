import type { t } from './common.ts';

/**
 * Bullet mark.
 */
export declare namespace Bullet {
  export type Lib = { readonly UI: t.FC<Props> };

  export type Props = {
    dot?: Dot.Props;
    theme?: t.CommonTheme;
    style?: t.Style.Input;
  } & LegacyProps;

  /**
   * Geometry and paint of the center mark.
   */
  export namespace Dot {
    export type Props = {
      /** Natural diameter in CSS pixels; defaults to 8. Caller styles may size the root. */
      diameter?: t.Pixels;
      /** Center paint over the theme background. Omit for the theme background itself. */
      fill?: t.Color.AlphaInput;
      /** Opacity of the 1px theme-foreground border (Light: 0.16; Dark: 0.22). */
      borderOpacity?: t.Percent;
      /** Background-color transition in milliseconds; omitted or zero means none. */
      colorTransition?: t.Msecs;
    };
  }
}

/** Input bridge until existing callers express their paint through `dot`. */
type LegacyProps = {
  size?: t.Pixels;
  selected?: boolean;
  filled?: boolean;
  selectedColor?: t.StringHex;
  filledColor?: t.StringHex;
  borderOpacity?: t.Percent;
  colorTransition?: t.Msecs;
};
