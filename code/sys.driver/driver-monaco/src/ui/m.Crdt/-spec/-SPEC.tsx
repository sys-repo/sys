import React from 'react';

import { Monaco } from '../../../m.Monaco/mod.ts';

import { Harness, PathView, Signal, Spec } from '../../-test.ui.ts';
import { MonacoEditor } from '../../ui.MonacoEditor/mod.ts';

import { Color, Crdt, D, Obj, type t } from '../common.ts';
import { createDebugSignals, Debug, type DebugProps, STORAGE_KEY } from './-SPEC.Debug.tsx';
import { LoadSplash } from './-ui.LoadSplash.tsx';

export default Spec.describe(D.displayName, async (e) => {
  const specimen = await createDebugSignals();
  const { repo, props: p } = specimen;

  function Root({ debug }: DebugProps) {
    return (
      <>
        <HostSubject debug={debug} />
        <HostPath debug={debug} />
      </>
    );
  }

  function DebugFooter() {
    return (
      <Crdt.UI.Repo.SyncSwitch
        repo={repo}
        storageKey={STORAGE_KEY.DEV}
        style={{ Padding: [14, 10] }}
      />
    );
  }

  function HostDocumentId(props: t.Crdt.DocumentId.Props) {
    const doc = p.doc;
    const theme = Color.theme(p.theme.value);
    return (
      <Crdt.UI.DocumentId.View
        background={theme.is.dark ? -0.06 : -0.04}
        theme={theme.name}
        buttonStyle={{ margin: 4 }}
        controller={{
          repo,
          signals: { doc },
          initial: { text: '' },
          storageKey: STORAGE_KEY.DEV,
        }}
        {...props}
      />
    );
  }

  function HostSubject({ debug }: DebugProps) {
    const p = debug.props;
    const v = Signal.toObject(p);
    const { monaco, editor, doc, path } = v;
    const bus$ = debug.bus$;

    /**
     * Visibility flags:
     */
    const [ready, setReady] = React.useState(false);
    React.useEffect(() => void setReady(false), [doc?.id, Obj.hash(path)]); // NB: restart spinner on doc/path change.
    React.useEffect(() => void setReady((prev) => (!v.render ? false : prev)), [v.render]);

    /**
     * Hook: CRDT data-binding.
     */
    Monaco.Crdt.useBinding({ bus$, monaco, editor, doc, path, foldMarks: true }, (e) => {
      setReady(true);
      console.info(`🧫 [READY] Monaco.Crdt.useBinding`);
      e.$.subscribe((e) => {
        if (e.kind === 'editor:crdt:marks') p.hiddenAreas.value = e.change.after;
        if (e.kind === 'editor:crdt:folding') p.hiddenAreas.value = e.areas;
      });
    });

    /**
     * Render:
     */
    if (!v.doc || !v.render) return <LoadSplash debug={debug} theme={v.theme} />;
    const renderKey = `${v.doc?.id}:${v.path?.join('.')}`;

    return (
      <MonacoEditor
        key={renderKey}
        debug={v.debug}
        theme={v.theme}
        //
        language={v.language}
        autoFocus
        spinning={!ready}
        //
        onDispose={({ editor }) => {
          if (!editor || p.editor.value !== editor) return;
          p.editor.value = undefined;
          p.monaco.value = undefined;
          p.hiddenAreas.value = undefined;
        }}
        onMounted={(e) => {
          console.info(`⚡️ MonacoEditor.onReady:`, e);
          p.monaco.value = e.monaco;
          p.editor.value = e.editor;

          if (repo) {
            Monaco.Crdt.Link.enable(e, repo, {
              onCreate: (ev) => console.info('Monaco.Crdt.Link.enable → ⚡️ onCreate:', ev),
              until: e.dispose$,
            });
          }
        }}
      />
    );
  }

  function HostPath({ debug }: DebugProps) {
    const v = Signal.toObject(debug.props);
    const { monaco, editor, doc, path } = v;
    const bus$ = debug.bus$;
    const debounce = v.debounce ? 40 : 0;
    const yaml = Monaco.Yaml.useYaml({
      bus$,
      monaco,
      editor,
      doc,
      path,
      debounce,
      errorMarkers: true,
    });
    if (yaml.current?.cursor.path.length === 0) return null;

    return (
      <PathView
        prefix={'Monaco.Dev.PathView:'}
        prefixColor={Color.CYAN}
        path={yaml.current?.cursor.path}
        theme={v.theme}
        style={{ Absolute: [null, 17, -30, 17] }}
      />
    );
  }

  e.it('init', (e) => {
    const ctx = Spec.ctx(e);
    const debug = specimen.host(ctx);
    const life = specimen.attach(ctx, {
      subject: {
        size: 'fill',
        margin: 150,
        display: 'grid',
        render: () => <Root debug={debug} />,
      },
      effects: [
        debug.forwardLogs,
        () => void Harness.Theme.background(ctx, p.theme.value, 1),
        () => {
          debug.listen();
          ctx.redraw();
        },
      ],
    });
    if (life.disposed) return;

    ctx.host.header.padding(0).render(() => <HostDocumentId />);

    ctx.debug.footer
      .border(-0.1)
      .padding(0)
      .render(() => <DebugFooter />);
  });

  e.it('ui:debug', (e) => {
    const ctx = Spec.ctx(e);
    ctx.debug.row(<Debug debug={specimen.host(ctx)} />);
  });
});
