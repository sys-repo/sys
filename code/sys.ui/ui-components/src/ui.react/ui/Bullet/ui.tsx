import { RingSpinner } from '../Spinners.Ring/mod.ts';
import { Color, css, D, Num, type t, useSizeObserver } from './common.ts';

const borderWidth = 1;
const layer = { gridArea: '1 / 1', placeSelf: 'center' } as const;
const overlayLayer = {
  position: 'absolute',
  overflow: 'visible',
  placeSelf: 'center',
} as const;

/** Paint a dot, with an optional decorative halo. */
export const Bullet: t.FC<t.Bullet.Props> = (props) => {
  const { dot, halo } = props;
  const theme = Color.theme(props.theme);
  const diameter = dot?.diameter ?? D.diameter;
  const fill = dot?.fill ?? theme.bg;
  const borderOpacity = dot?.borderOpacity ?? D.borderOpacity[theme.name];
  const colorTransition = dot?.colorTransition ?? 0;
  const overlay = halo?.layout === 'overlay';
  const size = useSizeObserver<HTMLDivElement>();
  // Measure the dot itself. Its symmetric border is outside the observed content box.
  const center = overlay && size.ready
    ? Math.max(size.width, size.height) + 2 * borderWidth
    : diameter;
  const ring = halo && {
    ...haloGeometry(center, halo),
    arc: halo.mode === 'spin',
    arcColor: haloArcColor(fill, theme),
    trackColor: halo.trackColor,
  };
  const reserved = overlay ? undefined : ring;
  const outer = reserved?.diameter ?? diameter;

  const styles = {
    base: css({
      Size: outer,
      position: 'relative',
      borderRadius: '50%',
      backgroundColor: reserved ? undefined : theme.bg,
      display: 'grid',
    }),
    // Only a reserved halo can impose a footprint on the root.
    floor: reserved && { minWidth: outer, minHeight: outer },
    ring: css(overlay ? overlayLayer : layer, { color: theme.fg, pointerEvents: 'none' }),
    center: css(layer, {
      Size: diameter,
      display: 'grid',
      borderRadius: '50%',
      backgroundColor: theme.bg,
    }),
    body: css({
      position: overlay ? 'relative' : undefined,
      display: overlay ? 'grid' : undefined,
      backgroundColor: fill,
      borderRadius: '50%',
      border: `solid ${borderWidth}px ${Color.alpha(theme.fg, borderOpacity)}`,
      transition: colorTransition ? `background-color ${colorTransition}ms ease` : undefined,
    }),
  };

  const surround = ring && <RingSpinner.UI {...ring} style={styles.ring} />;
  const body = (
    <div ref={overlay ? size.ref : undefined} className={styles.body.class}>
      {overlay && surround}
    </div>
  );
  return (
    <div className={css(styles.base, props.style, styles.floor).class}>
      {reserved && surround}
      {reserved ? <div className={styles.center.class}>{body}</div> : body}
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

function haloGeometry(center: t.Pixels, { weight, gap }: t.Bullet.Halo.Props) {
  const naturalGap = center <= D.diameter
    ? Math.max(3, center / 2)
    : Math.min(7, Math.ceil(4 * Math.sqrt(center / D.diameter)));
  const naturalThickness = Math.max(3, Num.round(naturalGap * 3 / 4));
  const thickness = weight === 'thin' ? Math.min(2, naturalThickness) : naturalThickness;
  const clearance = Num.Is.finite(gap) && gap >= 0 ? gap : naturalGap;
  return { diameter: center + 2 * (clearance + thickness), thickness };
}
