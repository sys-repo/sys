import { Harness, Signal, Spec } from '../../ui/-test.ui.ts';
import { Crdt, D, Obj, STORAGE_KEY } from '../common.ts';
import { Sample } from '../mod.ts';
import { createDebugSignals, Debug } from './-SPEC.Debug.tsx';

export default Spec.describe(D.displayName, async (e) => {
  const debug = await createDebugSignals();
  const { signals, repo, props: p } = debug;
  const dev = Obj.Path.curry<boolean>(['foo.parsed', '.', 'dev']);

  e.it('init', (e) => {
    const ctx = Spec.ctx(e);

    const life = debug.attach(ctx, {
      effects: [
        () => void Harness.Theme.background(ctx, p.theme.value, 1),
        () => {
          debug.listen();
          updateLayout();
          ctx.redraw();
        },
      ],
    });
    if (life.disposed) return;

    function updateLayout() {
      const doc = signals.doc.value;
      const debugMargin = p.debugMargin.value;
      const isDev = dev.get(doc?.current, true) === true;
      ctx.debug.width(isDev ? 390 : 0);
      ctx.subject.size('fill', debugMargin ? 100 : 0);
    }

    function onRequestRedraw() {
      // React can still deliver document events after the harness retires this attachment.
      if (!life.disposed) updateLayout();
    }

    ctx.subject.display('grid').render(() => {
      const v = Signal.toObject(p);
      return (
        <Sample
          debug={v.debug}
          theme={v.theme}
          repo={repo}
          factory={v.factory}
          signals={signals}
          onRequestRedraw={onRequestRedraw}
        />
      );
    });

    ctx.debug.footer
      .border(-0.1)
      .padding(0)
      .render(() => {
        return (
          <Crdt.UI.Repo.SyncSwitch
            repo={repo}
            storageKey={STORAGE_KEY.DEV}
            style={{ Padding: [14, 10] }}
          />
        );
      });
  });

  e.it('ui:debug', (e) => {
    const ctx = Spec.ctx(e);
    ctx.debug.row(<Debug debug={debug} />);
  });
});
