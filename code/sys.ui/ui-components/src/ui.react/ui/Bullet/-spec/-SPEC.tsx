import { Harness, Spec } from '../../-test.ui.ts';
import { Bullet } from '../mod.ts';
import { createDebugSignals, Debug } from './-SPEC.Debug.tsx';
import { Color, D, Signal } from './common.ts';

export default Spec.describe(D.name, (e) => {
  const debug = createDebugSignals();
  const p = debug.props;

  e.it('init', (e) => {
    const ctx = Spec.ctx(e);

    debug.attach(ctx, {
      subject: {
        size: undefined,
        display: 'grid',
        render: () => <Bullet {...Signal.toObject(p)} />,
      },
      effects: [
        () => {
          const theme = Color.theme(p.theme.value);
          Harness.Theme.background(ctx, theme.name);
          ctx.host.tracelineColor(Color.alpha(theme.fg, 0.06));
        },
        () => {
          debug.listen();
          ctx.redraw();
        },
      ],
    });
  });

  e.it('ui:debug', (e) => {
    const ctx = Spec.ctx(e);
    ctx.debug.row(<Debug debug={debug} />);
  });
});
