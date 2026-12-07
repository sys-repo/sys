import { Color, css, D, type t } from './common.ts';

export const RingSpinner: t.FC<t.RingSpinner.Props> = (props) => {
  const theme = Color.theme(props.theme);
  const base = css({ color: theme.fg, padding: 10 });

  return (
    <div className={css(base, props.style).class} data-component={D.displayName}>
      {D.name} specimen
    </div>
  );
};
