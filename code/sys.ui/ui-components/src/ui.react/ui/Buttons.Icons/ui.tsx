import { Button, ButtonGlyph, Color, css, D, Icons, type t } from './common.ts';

export const Close = preset(Icons.Close);
export const Tick = preset(Icons.Check);
export const Face = preset(Icons.Face);
export const MicOn = preset(Icons.Mic.On);
export const MicOff = preset(Icons.Mic.Off);
export const Settings = preset(Icons.Settings.Default);

function preset(Glyph: t.IconRenderer): t.FC<t.ButtonsIcons.Props> {
  return function IconButton({ debug = false, size = D.size, style, ...button }) {
    const styles = { base: css({ backgroundColor: Color.ruby(debug) }) };
    return (
      <Button {...button} style={[styles.base, style]}>
        <ButtonGlyph Glyph={Glyph} size={size} />
      </Button>
    );
  };
}
