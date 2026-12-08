import { DocumentId } from '@sys/driver-automerge/web/ui';
import { Harness, Signal, Spec } from '../../-test.ui.ts';

import { D } from '../common.ts';
import { TextPanel } from '../mod.ts';
import { createDebugSignals, Debug, STORAGE_KEY } from './-SPEC.Debug.tsx';

export default Spec.describe(D.displayName, (e) => {
  const debug = createDebugSignals();
  const repo = debug.repo;
  const p = debug.props;

  function Root() {
    const v = Signal.toObject(p);
    const { padding } = v;
    return (
      <TextPanel
        label={v.label}
        doc={v.doc}
        path={v.path}
        debug={v.debug}
        theme={v.theme}
        scroll={v.scroll}
        style={{ padding }}
      />
    );
  }

  function DebugDocumentId() {
    const doc = p.doc;
    return (
      <DocumentId.View
        buttonStyle={{ margin: 4 }}
        controller={{
          repo,
          signals: { doc },
          initial: { text: '' },
          storageKey: STORAGE_KEY.DEV,
        }}
      />
    );
  }

  e.it('init', (e) => {
    const ctx = Spec.ctx(e);

    const life = debug.attach(ctx, {
      subject: { size: [350, 200], display: 'grid', render: () => <Root /> },
      effects: [
        () => void Harness.Theme.background(ctx, p.theme.value, 1),
        () => {
          debug.listen();
          ctx.redraw();
        },
      ],
    });
    if (life.disposed) return;

    ctx.debug.header
      .padding(0)
      .border(-0.1)
      .render(() => <DebugDocumentId />);
  });

  e.it('ui:debug', (e) => {
    const ctx = Spec.ctx(e);
    ctx.debug.row(<Debug debug={debug} />);
  });
});
