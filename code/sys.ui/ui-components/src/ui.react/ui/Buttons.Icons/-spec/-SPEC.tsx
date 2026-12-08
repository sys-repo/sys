import { Harness, Signal, Spec } from '../../-test.ui.ts';
import { D } from '../common.ts';
import { IconButtons } from '../mod.ts';
import { createOpening, Debug, type DebugSignals } from './-SPEC.Debug.tsx';

export default Spec.describe(D.displayName, (e) => {
  type Context = ReturnType<typeof Spec.ctx>;
  const open = createOpening();
  const openings = new WeakMap<Context, { id: string; debug: DebugSignals }>();

  function controls(ctx: Context) {
    const { id } = ctx.toObject();
    const current = openings.get(ctx);
    if (current?.id === id) return current.debug;
    const debug = open();
    openings.set(ctx, { id, debug });
    return debug;
  }

  function Root({ debug }: { debug: DebugSignals }) {
    const v = Signal.toObject(debug.props);
    const IconButton = IconButtons[v.show];
    return (
      <IconButton
        debug={v.debug}
        theme={v.theme}
        onClick={(e) => console.info(`⚡️ onClick:`, e)}
      />
    );
  }

  e.it('init', (e) => {
    const ctx = Spec.ctx(e);

    const debug = controls(ctx);
    debug.attach(ctx, {
      subject: { size: undefined, display: 'grid', render: () => <Root debug={debug} /> },
      effects: [
        () => void Harness.Theme.background(ctx, debug.props.theme.value, 1),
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
