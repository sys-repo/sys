import { RingSpinner } from '../Spinners.Ring/mod.ts';
import { Color, css, D, Num, type t } from './common.ts';

const layer = { gridArea: '1 / 1', placeSelf: 'center' } as const;

/** Paint a dot, with an optional decorative halo. */
export const Bullet: t.FC<t.Bullet.Props> = (props) => {
  const { dot, halo } = props;
  const theme = Color.theme(props.theme);
  const diameter = dot?.diameter ?? D.diameter;
  const fill = dot?.fill ?? theme.bg;
  const borderOpacity = dot?.borderOpacity ?? D.borderOpacity[theme.name];
  const colorTransition = dot?.colorTransition ?? 0;
  const ring = halo && {
    ...haloGeometry(diameter, halo.gap),
    arc: halo.mode === 'spin',
    arcColor: haloArcColor(fill, theme),
    trackColor: halo.trackColor,
  };
  const outer = ring?.diameter ?? diameter;

  const styles = {
    base: css({
      Size: outer,
      position: 'relative',
      borderRadius: '50%',
      backgroundColor: ring ? undefined : theme.bg,
      display: 'grid',
    }),
    // Caller styles size the root, but cannot shrink it below the ring.
    floor: ring && { minWidth: outer, minHeight: outer },
    ring: css(layer, { color: theme.fg, pointerEvents: 'none' }),
    center: css(layer, {
      Size: diameter,
      display: 'grid',
      borderRadius: '50%',
      backgroundColor: theme.bg,
    }),
    body: css({
      backgroundColor: fill,
      borderRadius: '50%',
      border: `solid 1px ${Color.alpha(theme.fg, borderOpacity)}`,
      transition: colorTransition ? `background-color ${colorTransition}ms ease` : undefined,
    }),
  };

  const body = <div className={styles.body.class} />;
  return (
    <div className={css(styles.base, props.style, styles.floor).class}>
      {ring && <RingSpinner.UI {...ring} style={styles.ring} />}
      {ring ? <div className={styles.center.class}>{body}</div> : body}
    </div>
  );
};

/**
 * Helpers:
 */
function haloArcColor(fill: t.Color.AlphaInput, theme: t.Color.Theme) {
  const hue = Color.toHex(fill);
  return hue === Color.WHITE || hue === theme.bg ? theme.fg : hue;
}

function haloGeometry(center: t.Pixels, gap?: t.Pixels) {
  // Below the default dot size, tighten clearance without thinning the ring.
  const naturalGap = center <= D.diameter
    ? Math.max(3, center / 2)
    : Math.min(7, Math.ceil(4 * Math.sqrt(center / D.diameter)));
  const thickness = Math.max(3, Num.round(naturalGap * 3 / 4));
  const clearance = Num.Is.finite(gap) && gap >= 0 ? gap : naturalGap;
  return { diameter: center + 2 * (clearance + thickness), thickness };
}
