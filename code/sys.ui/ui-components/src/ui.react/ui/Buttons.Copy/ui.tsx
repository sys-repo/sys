import { Button, ButtonGlyph, Color, css, D, Icons, type t } from './common.ts';

/**
 * Render a Copy control without owning write state.
 */
export const CopyButton: t.FC<t.CopyButton.Props> = (props) => {
  const { onCopy, status, debug = false, size = D.size, 'aria-label': name = D.label } = props;
  const Glyph = status?.kind === 'copied' ? Icons.Copy.Tick : Icons.Copy.Basic;
  const outcome = status?.kind === 'idle' ? undefined : status;

  /**
   * Render:
   */
  const styles = {
    base: css({ backgroundColor: Color.ruby(debug) }),
    status: css({ position: 'absolute', Size: 1, overflow: 'hidden', clipPath: 'inset(50%)' }),
  };

  // Keep the region mounted while opted in; a new key republishes identical text.
  const elMessage = outcome && (
    <span key={outcome.id}>{outcome.kind === 'copied' ? 'Copied' : 'Copy failed'}</span>
  );
  const elStatus = status && <span role='status' className={styles.status.class}>{elMessage}</span>;

  return (
    <>
      <Button
        aria-label={name}
        tooltip={props.tooltip}
        enabled={onCopy ? props.enabled : false}
        theme={props.theme}
        focusBounds='control'
        style={[styles.base, props.style]}
        onClick={() => void onCopy?.()}
      >
        <ButtonGlyph Glyph={Glyph} size={size} />
      </Button>
      {elStatus}
    </>
  );
};
