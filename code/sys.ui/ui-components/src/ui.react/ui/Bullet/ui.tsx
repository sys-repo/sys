import { Color, css, D, type t } from './common.ts';

type P = t.Bullet.Props;

/** Paint one dot; its body fills the caller-sized root. */
export const Bullet: t.FC<P> = (props) => {
  const theme = Color.theme(props.theme);
  const { dot } = props;
  const diameter = dot?.diameter ?? D.diameter;
  const fill = dot?.fill ?? theme.bg;
  const borderOpacity = dot?.borderOpacity ?? D.borderOpacity[theme.name];
  const colorTransition = dot?.colorTransition ?? 0;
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
