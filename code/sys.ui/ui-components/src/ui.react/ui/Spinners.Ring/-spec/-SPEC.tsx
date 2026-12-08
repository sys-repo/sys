import { Harness, Signal, Spec } from '../../-test.ui.ts';
import { createDebugSignals, Debug, type DebugSignals } from './-SPEC.Debug.tsx';
import { Subject } from './-ui.Subject.tsx';
import { D } from './common.ts';

export default Spec.describe(D.displayName, (e) => {
  type Context = ReturnType<typeof Spec.ctx>;
  type Opening = { id: string; debug: DebugSignals };
  const openings = new WeakMap<Context, Opening>();

  function controls(ctx: Context) {
    const { id } = ctx.toObject();
    const current = openings.get(ctx);
    if (current?.id === id) return current.debug;
    const debug = createDebugSignals();
    openings.set(ctx, { id, debug });
    return debug;
  }

  e.it('init', (e) => {
    const ctx = Spec.ctx(e);
    const debug = controls(ctx);
    const p = debug.props;

    debug.attach(ctx, {
      subject: {
        size: undefined,
        display: 'grid',
        render: () => <Subject {...Signal.toObject(p)} />,
      },
      effects: [
        () => void Harness.Theme.background(ctx, p.theme.value ?? 'Dark'),
        () => {
          debug.listen();
          void ctx.redraw();
        },
      ],
    });
  });

  e.it('ui:debug', (e) => {
    const ctx = Spec.ctx(e);
    ctx.debug.row(<Debug debug={controls(ctx)} />);
  });
});
