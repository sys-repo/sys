import { Harness, Signal, Spec, Crdt } from '../../-test.ui.ts';
import { Color, D, STORAGE_KEY } from '../common.ts';
import { Document } from '../mod.ts';
import { Debug, createDebugSignals } from './-SPEC.Debug.tsx';

export default Spec.describe(D.displayName, async (e) => {
  const debug = await createDebugSignals();
  const repo = debug.repo;
  const p = debug.props;

  function Root() {
    const v = Signal.toObject(p);
    if (!v.render) return null;
    return <Document.Info debug={v.debug} theme={v.theme} doc={v.doc} repo={repo} />;
  }

  e.it('init', (e) => {
    const ctx = Spec.ctx(e);
    debug.attach(ctx, {
      subject: { size: [320, null], display: 'grid', render: () => <Root /> },
      effects: [
        () => void Harness.Theme.background(ctx, p.theme.value, 1),
        () => {
          debug.listen();
          ctx.redraw();
        },
      ],
    });

    ctx.host.tracelineColor(0.03);
    ctx.host.header.padding(0).render(() => {
      const v = Signal.toObject(p);
      const theme = Color.theme(v.theme);
      return (
        <Document.Id.View
          theme={v.theme}
          style={{ backgroundColor: Color.alpha(theme.fg, 0.04) }}
          buttonStyle={{ margin: 4 }}
          controller={{
            repo,
            signals: { doc: p.doc },
            storageKey: STORAGE_KEY.DEV,
          }}
        />
      );
    });

    ctx.debug.footer
      .border(-0.1)
      .padding(10)
      .render(() => {
        return <Crdt.UI.Repo.SyncSwitch repo={repo} storageKey={STORAGE_KEY.DEV} />;
      });
  });

  e.it('ui:debug', (e) => {
    const ctx = Spec.ctx(e);
    ctx.debug.row(<Debug debug={debug} />);
  });
});
