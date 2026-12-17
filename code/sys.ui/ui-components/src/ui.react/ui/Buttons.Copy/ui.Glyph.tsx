import { ButtonGlyph, Color, D, Icons, type t } from './common.ts';

// Darken the shared green for contrast against both standard theme backgrounds.
const success = { color: Color.darken(Color.GREEN, 6) };

/** Draw Copy feedback inside a caller-owned control. */
export const CopyGlyph: t.FC<t.CopyButton.GlyphProps> = ({ size = D.size, status }) => {
  const copied = status?.kind === 'copied';
  const Glyph = copied ? Icons.Copy.Tick : Icons.Copy.Basic;
  const style = copied ? success : undefined;
  return <ButtonGlyph Glyph={Glyph} size={size} style={style} />;
};
