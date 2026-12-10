import type { Ref } from 'react';
import { css, type t } from './common.ts';

type Props = {
  Glyph: t.IconRenderer;
  size: t.Pixels;
  className?: string;
  style?: t.Style.Props;
  ref?: Ref<HTMLSpanElement>;
};

/** Decorative glyph with an exact square viewport. The caller owns the control. */
export const ButtonGlyph: t.FC<Props> = ({ Glyph, size, className, style, ref }) => {
  const styles = { base: css({ display: 'grid' }) };
  return (
    <span ref={ref} aria-hidden='true' className={className ?? styles.base.class} style={style}>
      <Glyph size={size} as='span' />
    </span>
  );
};
