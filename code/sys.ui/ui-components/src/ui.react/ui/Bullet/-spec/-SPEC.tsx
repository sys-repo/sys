import { Harness, Spec } from '../../-test.ui.ts';
import { Bullet } from '../mod.ts';
import { createDebugSignals, Debug } from './-SPEC.Debug.tsx';
import { visibleFill } from './-samples.ts';
import { Color, D, Signal, type t } from './common.ts';

export default Spec.describe(D.name, (e) => {
  const debug = createDebugSignals();
  const p = debug.props;

  function Root() {
    const { diameter, halo: mode, haloLayout: layout, paint, theme } = Signal.toObject(p);
    const palette = Color.theme(theme);
    const fill = visibleFill(paint, palette);
    const halo: t.Bullet.Props['halo'] = mode === 'solid'
      ? { mode: 'ring', layout, trackColor: fill ?? palette.fg }
      : mode && { mode, layout, trackColor: mode === 'pulse' ? fill : undefined };
    return <Bullet.UI theme={theme} dot={{ diameter, fill }} halo={halo} />;
  }

  e.it('init', (e) => {
    const ctx = Spec.ctx(e);

    debug.attach(ctx, {
      subject: { size: undefined, display: 'grid', render: () => <Root /> },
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
