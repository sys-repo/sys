import { Button, Color, css, D, type t } from './common.ts';
import { CopyGlyph } from './ui.Glyph.tsx';

/**
 * Render a Copy control without owning write state.
 */
export const CopyButton: t.FC<t.CopyButton.Props> = (props) => {
  const { onCopy, status, debug = false, size, 'aria-label': name = D.label } = props;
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
        tabIndex={props.tabIndex}
        enabled={onCopy ? props.enabled : false}
        theme={props.theme}
        focusBounds='control'
        style={[styles.base, props.style]}
        onClick={() => void onCopy?.()}
      >
        <CopyGlyph size={size} status={status} />
      </Button>
      {elStatus}
    </>
  );
};
