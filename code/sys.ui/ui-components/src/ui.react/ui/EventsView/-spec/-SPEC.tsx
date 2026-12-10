import { Anchor } from '@sys/ui-components/react/anchor';
import { EventsView } from '@sys/ui-components/react/event';
import { Harness, Signal, Spec } from '../../-test.ui.ts';
import { createDebugSignals, Debug } from './-SPEC.Debug.tsx';
import { samples } from './-u.samples.ts';
import { D } from './common.ts';

export default Spec.describe(D.displayName, (e) => {
  const debug = createDebugSignals();
  const p = debug.props;

  function Root() {
    const v = Signal.toObject(p);
    const onToggle = (next: boolean) => void (p.expanded.value = next);
    const disclosure = v.disclosureOwner === 'host'
      ? { expanded: v.expanded, onToggle }
      : undefined;
    const { items } = samples[v.sample];
    const renderItem = v.renderer === 'kind' ? undefined : (event: (typeof items)[number]) => (
      v.renderer === 'link'
        ? (
          <Anchor.UI
            href='https://example.com/'
            title='Caller tooltip'
            theme={v.theme}
            truncate
            style={{ maxWidth: '100%', verticalAlign: 'top' }}
          >
            {event.message}
          </Anchor.UI>
        )
        : event.message
    );
    return (
      <EventsView.UI
        items={items}
        disclosure={disclosure}
        tail={v.tail}
        renderItem={renderItem}
        labels={v.customLabels
          ? { latest: 'Latest supplied occurrence', events: 'History' }
          : undefined}
        theme={v.theme}
        mode={v.mode}
        mono={v.mono}
        debug={v.debug}
      />
    );
  }

  e.it('init', (e) => {
    const ctx = Spec.ctx(e);

    debug.attach(ctx, {
      subject: { size: [280, 180], display: 'grid', render: () => <Root /> },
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
