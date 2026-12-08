import { Color, css, D, type t } from './common.ts';

type P = t.Bullet.Props;

/** Paint one dot; its body fills the caller-sized root. */
export const Bullet: t.FC<P> = (props) => {
  const theme = Color.theme(props.theme);
  const { diameter, fill, borderOpacity, colorTransition } = resolveDot(props, theme);
  const styles = {
    base: css({
      Size: diameter,
      position: 'relative',
      borderRadius: '50%',
      backgroundColor: theme.bg,
      display: 'grid',
    }),
    body: css({
      borderRadius: '50%',
      border: `solid 1px ${Color.alpha(theme.fg, borderOpacity)}`,
      backgroundColor: fill,
      transition: colorTransition ? `background-color ${colorTransition}ms ease` : undefined,
    }),
  };

  return (
    <div className={css(styles.base, props.style).class}>
      <div className={styles.body.class}></div>
    </div>
  );
};

/** Normalize per field so a caller can migrate geometry without changing paint. */
function resolveDot(props: P, theme: t.Color.Theme): Required<t.Bullet.Dot.Props> {
  const { dot } = props;
  return {
    diameter: dot?.diameter ?? props.size ?? D.diameter,
    fill: dot?.fill ?? legacyFill(props, theme),
    borderOpacity: dot?.borderOpacity ?? props.borderOpacity ?? D.borderOpacity[theme.name],
    colorTransition: dot?.colorTransition ?? props.colorTransition ?? D.colorTransition,
  };
}

function legacyFill(props: P, theme: t.Color.Theme) {
  if (props.selected) return props.selectedColor ?? Color.BLUE;
  if (props.filled) return props.filledColor ?? Color.alpha(theme.fg, 0.16);
  return theme.bg;
}
