import { Button } from '@sys/ui-components/react/button';
import { Buttons } from '@sys/ui-components/react/buttons';
import { useRef } from 'react';
import { Harness, Signal, Spec } from '../../-test.ui.ts';
import { Color, css, D, type t } from './common.ts';
import { createDebugSignals, Debug } from './-SPEC.Debug.tsx';

export default Spec.describe(D.displayName, (e) => {
  const debug = createDebugSignals();
  const { props: p, state } = debug;

  function Root() {
    const copyCount = useRef(0);
    const v = Signal.toObject(p);
    async function write() {
      const text = `copied-${++copyCount.current}`;
      try {
        await navigator.clipboard.writeText(text);
      } catch (error) {
        state.result.value = 'Copy failed';
        throw error;
      }
      state.result.value = `${text} copied`;
    }

    const props = { ...v, tooltip: 'Copy to clipboard', onCopy: write };
    return state.sample.value === 'managed'
      ? <Buttons.Copy.Confirmed {...props} />
      : <SharedCopy {...props} />;
  }

  e.it('init', (e) => {
    const ctx = Spec.ctx(e);

    debug.attach(ctx, {
      subject: { size: undefined, display: 'grid', render: () => <Root /> },
      effects: [
        () => void Harness.Theme.background(ctx, p.theme.value, 1),
        () => {
          ctx.host.footer.padding([12, 16]).render(() => {
            const theme = Color.theme(p.theme.value);
            const style = css({ color: theme.fg, fontSize: 12 });
            return <span className={style.class}>{state.result.value ?? 'No copy yet'}</span>;
          });
        },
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

/** Two triggers share one write; only the icon presents its status. */
function SharedCopy(props: t.CopyButton.ConfirmedProps & { onCopy: t.CopyButton.OnCopy }) {
  const { onCopy, ...button } = props;
  const { activate, status } = Buttons.Copy.useAction(onCopy);
  const style = css({ display: 'grid', gridAutoFlow: 'column', alignItems: 'center', gap: 12 });
  return (
    <div className={style.class}>
      <Buttons.Copy.UI {...button} onCopy={activate} status={status} />
      <Button theme={props.theme} onClick={() => void activate()}>Copy from text button</Button>
    </div>
  );
}
