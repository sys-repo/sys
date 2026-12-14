import { css, Num, type t } from './common.ts';

type Props = {
  readonly omitted: number;
  readonly ordinalStyle: t.Style.Input;
};

/** Continue the ordinal column without adding a cursor target. */
export function ContinuationMarker({ omitted, ordinalStyle }: Props) {
  const noun = omitted === 1 ? 'event' : 'events';
  const description = `${Num.toString(omitted)} earlier ${noun} not shown`;
  const styles = {
    // Fit under even a single digit without contributing to the track width.
    glyph: css(ordinalStyle, {
      display: 'flex',
      justifyContent: 'right',
      contain: 'inline-size',
      marginBlockStart: '-4px',
    }),
    description: css({ position: 'absolute', Size: 1, overflow: 'hidden', clipPath: 'inset(50%)' }),
  };
  return (
    <>
      <span aria-hidden='true' className={styles.glyph.class}>…</span>
      <span className={styles.description.class}>{description}</span>
    </>
  );
}
