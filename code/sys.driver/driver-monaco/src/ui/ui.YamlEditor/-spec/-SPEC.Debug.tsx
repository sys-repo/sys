import type React from 'react';
import { YamlObjectView } from '../../-dev/mod.ts';

import { editorHosts } from '../../-spec.editorHosts.ts';
import { observeDocumentPatches } from '../../-spec.observeDocumentPatches.ts';
import { createUiRepo, Spec } from '../../-test.ui.ts';
import { Crdt, css, D, Dev, LocalStorage, Obj, Signal, STORAGE_KEY, type t } from './common.ts';
import { normalizeSourcePath } from '../u.ts';

type P = t.YamlEditorProps;
type Storage = Pick<P, 'theme' | 'debug' | 'path' | 'diagnostics'> & {
  editor: Pick<
    t.YamlEditorMonacoProps,
    'margin' | 'minimap' | 'spinning' | 'enabled' | 'debounce' | 'wordWrap'
  >;
  documentId: Pick<t.YamlEditorDocumentIdProps, 'visible' | 'readOnly' | 'urlKey'>;
  footer: P['footer'];
  storeParsedYaml?: boolean;
  render?: boolean;
};

const defaults: Storage = {
  debug: false,
  render: true,
  storeParsedYaml: false,
  //
  theme: 'Dark',
  path: ['foo'],
  diagnostics: D.diagnostics,
  documentId: { visible: true, readOnly: false, urlKey: undefined },
  editor: {
    margin: 0,
    minimap: false,
    spinning: false,
    enabled: true,
    debounce: D.debounce,
    wordWrap: true,
  },
  footer: { visible: true, repo: true },
};

/**
 * Types:
 */
export type DebugProps = { debug: DebugSignals; style?: t.CssInput };
export type DebugSignals = ReturnType<ReturnType<typeof createDebugSignals>['host']>;

/**
 * Signals:
 */
export function createDebugSignals() {
  const s = Signal.create;
  const store = LocalStorage.immutable<Storage>(`dev:${D.displayName}`, defaults);
  const snap = store.current;

  const doc = s<t.CrdtRef>();

  const props = {
    render: s(snap.render),
    debug: s(snap.debug),
    storeParsedYaml: s(snap.storeParsedYaml),

    theme: s(snap.theme),
    path: s(snap.path),
    diagnostics: s(snap.diagnostics),

    documentId: {
      visible: s((snap.documentId ?? {}).visible),
      readOnly: s((snap.documentId ?? {}).readOnly),
      urlKey: s((snap.documentId ?? {}).urlKey),
      storageKey: STORAGE_KEY.DEV,
    },
    editor: {
      margin: s((snap.editor ?? {}).margin),
      minimap: s((snap.editor ?? {}).minimap),
      spinning: s((snap.editor ?? {}).spinning),
      enabled: s((snap.editor ?? {}).enabled),
      debounce: s((snap.editor ?? {}).debounce),
      wordWrap: s((snap.editor ?? {}).wordWrap),
    },
    footer: {
      visible: s((snap.footer ?? {}).visible),
      repo: s((snap.footer ?? {}).repo),
    },
  };

  const p = props;
  const { attach } = Spec.attachments({
    shared() {
      using setup = new DisposableStack();
      setup.defer(Signal.effect(() => store.change(writePreferences)));
      setup.defer(observeDocumentPatches(doc));

      const resources = setup.move();
      return () => resources.dispose();
    },
  });

  const host = editorHosts((bus$) => {
    const signals = { doc, yaml: s<t.EditorYaml.State>(), editor: s<t.Monaco.Editor>() };
    return {
      props,
      signals,
      bus$,
      listen() {
        Signal.listen(props, true);
        Signal.listen(signals);
      },
      reset() {
        Signal.walk(p, (e) => e.mutate(Obj.Path.get(defaults, e.path)));
      },
    };
  });

  return {
    props,
    attach,
    host,
    repo: createUiRepo(),
    get path() {
      const storeYaml = p.storeParsedYaml.value;
      const path = normalizeSourcePath(p.path.value);
      return storeYaml && path
        ? { source: path, target: Obj.Path.appendSuffix(path, '.parsed') }
        : path;
    },
  };

  function writePreferences(draft: Storage) {
    draft.debug = p.debug.value;
    draft.render = p.render.value;
    draft.storeParsedYaml = p.storeParsedYaml.value;

    draft.path = p.path.value;
    draft.diagnostics = p.diagnostics.value;
    draft.theme = p.theme.value;

    draft.editor ??= {};
    draft.editor.margin = p.editor.margin.value;
    draft.editor.minimap = p.editor.minimap.value;
    draft.editor.spinning = p.editor.spinning.value;
    draft.editor.enabled = p.editor.enabled.value;
    draft.editor.debounce = p.editor.debounce.value;
    draft.editor.wordWrap = p.editor.wordWrap.value;

    draft.documentId ??= {};
    draft.documentId.visible = p.documentId.visible.value;
    draft.documentId.readOnly = p.documentId.readOnly.value;
    draft.documentId.urlKey = p.documentId.urlKey.value;

    draft.footer ??= {};
    draft.footer.visible = p.footer.visible.value;
    draft.footer.repo = p.footer.repo.value;
  }
}

const Styles = {
  title: css({
    fontWeight: 'bold',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  }),
};

/**
 * Component:
 */
export const Debug: React.FC<DebugProps> = (props) => {
  const { debug } = props;
  const s = debug.signals;
  const p = debug.props;
  const sourcePath = () => Obj.Path.appendSuffix(normalizeSourcePath(p.path.value), '.parsed');

  Signal.useRedrawEffect(() => debug.listen());
  Crdt.UI.useRev(s.doc?.value, {
    path: sourcePath(),
    onRedraw: (e) => console.info(`⚡️ onRedraw:`, e),
  });

  /**
   * Render:
   */
  const styles = { base: css({}) };

  return (
    <div className={css(styles.base, props.style).class}>
      <div className={Styles.title.class}>
        <div>{`${D.name}`}</div>
        <div>{'YAML'}</div>
      </div>
      <Dev.Button
        block
        label={() => `render: ${p.render.value}`}
        onClick={() => Signal.toggle(p.render)}
      />

      <Dev.Button
        block
        label={() => {
          const v = p.storeParsedYaml.value;
          return `store parsed yaml: ${v} ${!v ? '← (memory only)' : ''}`;
        }}
        onClick={() => Signal.toggle(p.storeParsedYaml)}
      />

      <hr />
      <Dev.Button
        block
        label={() => `theme: ${p.theme.value ?? '<undefined>'}`}
        onClick={() => Signal.cycle<t.CommonTheme>(p.theme, ['Light', 'Dark'])}
      />
      <Dev.Button
        block
        label={() => {
          const v = p.path.value;
          return `path: ${v ? `[ ${v} ]` : `<undefined>`}`;
        }}
        onClick={() => Signal.cycle(p.path, [['foo'], ['slug'], ['sample', 'deep'], undefined])}
      />

      <hr />
      <Dev.Button
        block
        label={() => `editor.margin: ${p.editor.margin.value ?? `<undefined>`}`}
        onClick={() => Signal.cycle(p.editor.margin, [0, 50, [100, 80], undefined])}
      />
      <Dev.Button
        block
        label={() => `editor.minimap: ${p.editor.minimap.value ?? `<undefined>`}`}
        onClick={() => Signal.toggle(p.editor.minimap)}
      />
      <Dev.Button
        block
        label={() => `editor.enabled: ${p.editor.enabled.value}`}
        onClick={() => Signal.toggle(p.editor.enabled)}
      />

      <Dev.Button
        block
        label={() => `editor.debounce: ${p.editor.debounce.value}`}
        onClick={() => Signal.cycle(p.editor.debounce, [0, 40, 100, 1000])}
      />
      <Dev.Button
        block
        label={() => `editor.spinning: ${p.editor.spinning.value}`}
        onClick={() => Signal.toggle(p.editor.spinning)}
      />
      <Dev.Button
        block
        label={() => `editor.wordWrap: ${p.editor.wordWrap.value}`}
        onClick={() => Signal.toggle(p.editor.wordWrap)}
      />

      <hr />
      <Dev.Button
        block
        label={() => `documentId.visible: ${p.documentId.visible.value ?? `<undefined>`}`}
        onClick={() => Signal.toggle(p.documentId.visible)}
      />
      <Dev.Button
        block
        label={() => `documentId.readOnly: ${p.documentId.readOnly.value ?? `<undefined>`}`}
        onClick={() => Signal.toggle(p.documentId.readOnly)}
      />
      <Dev.Button
        block
        label={() => `documentId.urlKey: ${p.documentId.urlKey.value ?? `<undefined>`}`}
        onClick={() => Signal.cycle(p.documentId.urlKey, ['foo', undefined])}
      />

      <hr />
      <Dev.Button
        block
        label={() => `footer.visible: ${p.footer.visible.value ?? `<undefined>`}`}
        onClick={() => Signal.toggle(p.footer.visible)}
      />
      <Dev.Button
        block
        label={() => `footer.repo: ${p.footer.repo.value ?? `<undefined>`}`}
        onClick={() => Signal.toggle(p.footer.repo)}
      />

      <hr />
      <div className={Styles.title.class}>{'Mutate'}</div>

      <Dev.Button
        block
        label={() => `delete: "${sourcePath()?.join('/')}"`}
        onClick={() => {
          const path = sourcePath();
          const doc = s.doc?.value;
          if (path) doc?.change((d) => Obj.Path.Mutate.delete(d, path));
        }}
      />

      <hr />
      <Dev.Button
        block
        label={() => `debug: ${p.debug.value}`}
        onClick={() => Signal.toggle(p.debug)}
      />
      <Dev.Button
        block
        label={() => `diagnostics: ${p.diagnostics.value}`}
        onClick={() => Signal.cycle(p.diagnostics, [D.diagnostics, 'none'])}
      />
      <Dev.Button
        block
        label={() => `(reset → reload)`}
        onClick={() => {
          debug.reset();
          window.location.reload();
        }}
      />

      <Dev.ObjectView name='debug' data={Signal.toObject(p)} expand={0} style={{ marginTop: 15 }} />
      <YamlObjectView
        style={{ marginTop: 5 }}
        bus$={debug.bus$}
        doc={s.doc?.value}
        editor={s.editor?.value}
      />
    </div>
  );
};
