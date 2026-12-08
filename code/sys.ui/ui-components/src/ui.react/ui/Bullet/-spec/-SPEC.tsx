import { Harness, Spec } from '../../-test.ui.ts';
import { Bullet } from '../mod.ts';
import { createDebugSignals, Debug } from './-SPEC.Debug.tsx';
import { visibleFill } from './-samples.ts';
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
        render() {
          const v = Signal.toObject(p);
          const fill = visibleFill(v, Color.theme(v.theme));
          const halo = v.halo && { mode: v.halo };
          return <Bullet.UI theme={v.theme} dot={{ diameter: v.size, fill }} halo={halo} />;
        },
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
