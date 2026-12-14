import { Harness, Signal, Spec } from '../../-test.ui.ts';
import { Monaco } from '../../mod.ts';
import { Color, Crdt, css, D, STORAGE_KEY } from '../common.ts';
import { createDebugSignals, Debug, type DebugProps } from './-SPEC.Debug.tsx';

export default Spec.describe(D.displayName, (e) => {
  const specimen = createDebugSignals();
  const { repo, props: p } = specimen;

  function Root({ debug }: DebugProps) {
    const v = Signal.toObject(p);
    if (!v.render) return null;

    return (
      <Monaco.Yaml.Editor
        bus$={debug.bus$}
        signals={debug.signals}
        repo={repo}
        documentId={v.documentId}
        editor={v.editor}
        footer={v.footer}
        path={specimen.path}
        diagnostics={v.diagnostics}
        debug={v.debug}
        theme={v.theme}
        onReady={(e) => {
          console.info(`⚡️ MonacoEditor.onReady:`, e);
          e.$.subscribe((e) => console.info(`⚡️ Monaco.Yaml.Editor/binding.$:`, e));
          Monaco.Crdt.Link.enable(e, repo, {
            onCreate: (ev) => console.info('Monaco.Crdt.Link.enable → ⚡️ onCreate:', ev),
            until: e.dispose$,
          });
        }}
        onDocumentLoaded={(e) => console.info(`⚡️ Monaco.Yaml.Editor.onDocumentLoaded:`, e)}
        onCursor={(e) => console.info(`⚡️ Monaco.Yaml.Editor.onCursor:`, e)}
      />
    );
  }

  function DebugFooter() {
    const theme = Color.theme();
    const border = `solid 1px ${Color.alpha(theme.fg, 0.1)}`;
    const styles = {
      base: css({ position: 'relative', boxSizing: 'border-box' }),
      info: css({ Padding: [15, 65], borderTop: border, borderBottom: border }),
      switch: css({ Padding: [14, 10] }),
    };
    return (
      <div className={styles.base.class}>
        <div className={styles.info.class}>
          <Crdt.UI.Repo.Info repo={repo} theme={theme.name} />
        </div>
        <div className={styles.switch.class}>
          <Crdt.UI.Repo.SyncSwitch repo={repo} storageKey={STORAGE_KEY.DEV} theme={theme.name} />
        </div>
      </div>
    );
  }

  e.it('init', (e) => {
    const ctx = Spec.ctx(e);
    const debug = specimen.host(ctx);
    const life = specimen.attach(ctx, {
      subject: {
        size: 'fill',
        margin: 100,
        display: 'grid',
        render: () => <Root debug={debug} />,
      },
      effects: [
        () => void Harness.Theme.background(ctx, p.theme.value, 1),
        () => {
          debug.listen();
          ctx.redraw();
        },
      ],
    });
    if (life.disposed) return;

    ctx.debug.footer
      .border(0)
      .padding(0)
      .render(() => <DebugFooter />);
  });

  e.it('ui:debug', (e) => {
    const ctx = Spec.ctx(e);
    ctx.debug.row(<Debug debug={specimen.host(ctx)} />);
  });
});
