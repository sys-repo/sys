import { Buttons } from '@sys/ui-components/react/buttons';
import { Harness, Signal, Spec } from '../../-test.ui.ts';
import { D, type t } from './common.ts';
import { createOpening, Debug } from './-SPEC.Debug.tsx';

export default Spec.describe(D.displayName, (e) => {
  type Context = ReturnType<typeof Spec.ctx>;
  const open = createOpening();
  const openings = new WeakMap<Context, { id: string; debug: t.DebugSignals }>();

  function controls(ctx: Context) {
    const { id } = ctx.toObject();
    const current = openings.get(ctx);
    if (current?.id === id) return current.debug;
    const debug = open();
    openings.set(ctx, { id, debug });
    return debug;
  }

  function Root({ debug }: { debug: t.DebugSignals }) {
    Signal.useRedrawEffect(debug.listen);
    const v = Signal.toObject(debug.props);
    return (
      <Buttons.Disclosure
        aria-label='Disclosure'
        tooltip='Expand or collapse'
        {...v}
        style={{ direction: debug.direction.value }}
        onToggle={(e) => {
          console.info('⚡️ onToggle:', e);
          debug.props.expanded.value = e.next;
        }}
      />
    );
  }

  e.it('init', (e) => {
    const ctx = Spec.ctx(e);

    const debug = controls(ctx);
    debug.attach(ctx, {
      subject: { size: undefined, display: 'grid', render: () => <Root debug={debug} /> },
      effects: [() => void Harness.Theme.background(ctx, debug.props.theme.value, 1)],
    });
  });

  e.it('ui:debug', (e) => {
    const ctx = Spec.ctx(e);
    ctx.debug.row(<Debug debug={controls(ctx)} />);
  });
});
