import { Buttons } from '@sys/ui-components/react/buttons';
import { useRef } from 'react';
import { Harness, Signal, Spec } from '../../-test.ui.ts';
import { D } from './common.ts';
import { createDebugSignals, Debug } from './-SPEC.Debug.tsx';

export default Spec.describe(D.displayName, (e) => {
  const debug = createDebugSignals();
  const p = debug.props;

  function Root() {
    const copyIndex = useRef(0);
    const v = Signal.toObject(p);
    return (
      <Buttons.Copy
        tooltip='Copy to clipboard'
        size={v.size}
        debug={v.debug}
        theme={v.theme}
        onCopy={(e) => {
          console.info('⚡️ onCopy:', e);
          return navigator.clipboard.writeText(`copied-${++copyIndex.current}`);
        }}
      />
    );
  }

  e.it('init', (e) => {
    const ctx = Spec.ctx(e);

    debug.attach(ctx, {
      subject: { size: undefined, display: 'grid', render: () => <Root /> },
      effects: [
        () => void Harness.Theme.background(ctx, p.theme.value, 1),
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
