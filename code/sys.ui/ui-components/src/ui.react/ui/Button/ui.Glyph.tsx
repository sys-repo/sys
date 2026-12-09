import { css, type t } from './common.ts';

/** Decorative glyph with an exact square viewport. The caller owns the control. */
export const ButtonGlyph: t.FC<{ Glyph: t.IconRenderer; size: t.Pixels }> = ({ Glyph, size }) => {
  const styles = { base: css({ display: 'grid' }) };
  return (
    <span aria-hidden='true' className={styles.base.class}>
      <Glyph size={size} as='span' />
    </span>
  );
};
