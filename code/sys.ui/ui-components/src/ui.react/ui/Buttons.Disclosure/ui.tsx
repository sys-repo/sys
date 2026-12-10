import { Button, Color, css, D, type t } from './common.ts';
import { DisclosureGlyph } from './ui.Glyph.tsx';

export const DisclosureButton: t.FC<t.DisclosureButton.Props> = (props) => {
  const { expanded, onToggle, debug = false, size = D.size, duration } = props;
  const styles = { base: css({ backgroundColor: Color.ruby(debug) }) };
  return (
    <Button
      aria-label={props['aria-label']}
      aria-controls={props['aria-controls']}
      aria-expanded={expanded}
      tooltip={props.tooltip}
      enabled={props.enabled}
      theme={props.theme}
      focusBounds='control'
      style={[styles.base, props.style]}
      onClick={() => onToggle({ next: !expanded })}
    >
      <DisclosureGlyph {...{ expanded, size, duration }} />
    </Button>
  );
};
