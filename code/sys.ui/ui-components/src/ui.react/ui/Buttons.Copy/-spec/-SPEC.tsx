import { Button, Buttons } from '@sys/ui-components/react/button';
import { useRef } from 'react';
import { Harness, Signal, Spec } from '../../-test.ui.ts';
import { Color, css, D, type t } from './common.ts';
import { createDebugSignals, Debug } from './-SPEC.Debug.tsx';

export default Spec.describe(D.displayName, (e) => {
  const debug = createDebugSignals();
  const { props: p, state } = debug;

  function Root() {
    Signal.useRedrawEffect(debug.listen);
    const copyCount = useRef(0);
    const v = Signal.toObject(p);
    async function write() {
      const text = `value-${++copyCount.current}`;
      try {
        await navigator.clipboard.writeText(text);
      } catch (error) {
        state.result.value = 'Copy failed';
        throw error;
      }
      state.result.value = `"${text}" copied to clipboard`;
    }

    const props = { ...v, tooltip: 'Copy to clipboard', onCopy: write };
    return state.sample.value === 'managed'
      ? <Buttons.Copy.Confirmed {...props} />
      : <SharedCopy {...props} />;
  }

  function Footer() {
    Signal.useRedrawEffect(debug.listen);
    const theme = Color.theme(p.theme.value);
    const style = css({ color: theme.fg, fontSize: 12 });
    return <span className={style.class}>{state.result.value ?? 'Nothing copied yet'}</span>;
  }

  e.it('init', (e) => {
    const ctx = Spec.ctx(e);

    debug.attach(ctx, {
      subject: { size: undefined, display: 'grid', render: () => <Root /> },
      effects: [
        () => void Harness.Theme.background(ctx, p.theme.value, 1),
        () => void ctx.host.footer.padding([12, 16]).render(() => <Footer />),
        () => {
          debug.listen();
          void ctx.redraw();
        },
      ],
    });
  });

  e.it('ui:debug', (e) => {
    const ctx = Spec.ctx(e);
    ctx.debug.row(<Debug debug={debug} />);
  });
});

/** Two triggers share one write; only the icon-only control announces the result. */
function SharedCopy(props: t.CopyButton.ConfirmedProps & { onCopy: t.CopyButton.OnCopy }) {
  const { onCopy, ...button } = props;
  const { activate, status } = Buttons.Copy.useAction(onCopy);
  const theme = Color.theme(button.theme);
  const styles = {
    base: css({ display: 'grid', justifyItems: 'start', gap: 16 }),
    labelAndGlyph: css({ display: 'inline-flex', alignItems: 'center', gap: 8 }),
    alternate: css({
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
      width: '100%',
      paddingTop: 10,
      borderTop: `1px solid ${theme.alpha(0.14).fg}`,
      color: theme.fg,
      fontSize: 12,
    }),
  };
  return (
    <div className={styles.base.class}>
      <Button
        enabled={button.enabled}
        theme={theme.name}
        focusBounds='control'
        onClick={() => void activate()}
      >
        <span className={styles.labelAndGlyph.class}>
          <span>Copy from text button</span>
          <Buttons.Copy.Glyph size={button.size} status={status} />
        </span>
      </Button>
      <div className={styles.alternate.class}>
        <span>Icon-only trigger</span>
        <Buttons.Copy.UI {...button} onCopy={activate} status={status} />
      </div>
    </div>
  );
}
