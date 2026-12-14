import { Button, ButtonGlyph, Color, css, D, Icons, type t } from './common.ts';
import { useCopyFeedback } from './use.CopyFeedback.ts';

export const CopyButton: t.FC<t.CopyButton.Props> = (props) => {
  const { onCopy, debug = false, size = D.size, 'aria-label': name = D.label } = props;
  const { activate, feedback } = useCopyFeedback(onCopy);
  const Glyph = feedback?.message === 'Copied' ? Icons.Copy.Tick : Icons.Copy.Basic;

  /**
   * Render:
   */
  const styles = {
    base: css({ backgroundColor: Color.ruby(debug) }),
    status: css({ position: 'absolute', Size: 1, overflow: 'hidden', clipPath: 'inset(50%)' }),
  };

  return (
    <>
      <Button
        aria-label={name}
        tooltip={props.tooltip}
        enabled={onCopy ? props.enabled : false}
        theme={props.theme}
        focusBounds='control'
        style={[styles.base, props.style]}
        onClick={activate}
      >
        <ButtonGlyph Glyph={Glyph} size={size} />
      </Button>
      <span role='status' className={styles.status.class}>
        {/* Keep the live region mounted; republish identical text for a new result. */}
        {feedback && <span key={feedback.id}>{feedback.message}</span>}
      </span>
    </>
  );
};
