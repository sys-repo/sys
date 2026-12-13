import { ButtonGlyph, D, Icons, type t } from './common.ts';

/** Draw Copy feedback inside a caller-owned control. */
export const CopyGlyph: t.FC<t.CopyButton.GlyphProps> = ({ size = D.size, status }) => {
  const Glyph = status?.kind === 'copied' ? Icons.Copy.Tick : Icons.Copy.Basic;
  return <ButtonGlyph Glyph={Glyph} size={size} />;
};
