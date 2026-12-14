import React from 'react';

import { Crdt } from '@sys/driver-automerge/web';
import { Lorem, Spec } from '../../-test.ui.ts';
import { css, D, Dev, Dispose, Is, LocalStorage, Obj, Signal, type t } from './common.ts';

export type SampleDoc = { text?: string };
type P = t.TextEditorProps;
type Storage = Pick<
  P,
  'theme' | 'debug' | 'autoFocus' | 'readOnly' | 'scroll' | 'singleLine' | 'path'
>;

export const STORAGE_KEY = { DEV: `dev:${D.displayName}.docid` };

/**
 * Types:
 */
export type DebugProps = { debug: DebugSignals; style?: t.CssInput };
export type DebugSignals = ReturnType<typeof createDebugSignals>;

/**
 * Signals:
 */
export function createDebugSignals() {
  const s = Signal.create;

  const defaults: Storage = {
    theme: 'Dark',
    debug: false,

    autoFocus: true,
    readOnly: D.readOnly,
    scroll: false,
    singleLine: true,
    path: ['text'],
  };
  const store = LocalStorage.immutable<Storage>(`dev:${D.displayName}`, defaults);
  const snap = store.current;

  const repo = Crdt.repo({
    storage: { database: 'dev.crdt' },
    network: [
      // { ws: 'sync.db.team' },
      { ws: 'waiheke.sync.db.team' },
    ],
  });

  const props = {
    redraw: s(0),
    debug: s(snap.debug),
    theme: s(snap.theme),

    readOnly: s<P['readOnly']>(snap.readOnly),
    scroll: s<P['scroll']>(snap.scroll),
    singleLine: s<P['singleLine']>(snap.singleLine),
    autoFocus: s<P['autoFocus']>(snap.autoFocus),

    doc: s<t.Crdt.Ref<SampleDoc>>(),
    path: s<P['path']>(snap.path),
  };
  const p = props;
  const { attach } = Spec.attachments({
    shared() {
      const effects = Dispose.stack();
      try {
        effects.defer(Signal.effect(() => store.change(writePreferences)));
        effects.defer(Signal.effect((run) => {
          p.doc.value?.events(run.life).$.subscribe(() => p.redraw.value++);
        }));
      } catch (error) {
        effects.dispose();
        throw error;
      }
      return effects.dispose;
    },
  });

  return { props, repo, localstore: store, listen, attach };

  function listen() {
    Signal.listen(props);
  }

  function writePreferences(draft: Storage) {
    draft.debug = p.debug.value;
    draft.theme = p.theme.value;
    draft.autoFocus = p.autoFocus.value;
    draft.readOnly = p.readOnly.value;
    draft.scroll = p.scroll.value;
    draft.singleLine = p.singleLine.value;
    draft.path = p.path.value;
  }
}

const Styles = {
  title: css({
    fontWeight: 'bold',
    marginBottom: 10,
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  }),
};

/**
 * Component:
 */
export const Debug: React.FC<DebugProps> = (props) => {
  const { debug } = props;
  const p = debug.props;
  Signal.useRedrawEffect(() => debug.listen());

  /**
   * Render:
   */
  const styles = {
    base: css({}),
  };

  return (
    <div className={css(styles.base, props.style).class}>
      <div className={Styles.title.class}>{D.name}</div>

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
        onClick={() => {
          Signal.cycle(p.path, [
            undefined,
            ['text'],
            ['foo', 'bar'],
            ['project', 'canvas', 'purpose'],
          ]);
        }}
      />

      <hr />
      <Dev.Button
        block
        label={() => `readOnly: ${p.readOnly.value ?? `<undefined> (default: ${D.readOnly})`}`}
        onClick={() => Signal.toggle(p.readOnly)}
      />
      <Dev.Button
        block
        label={() => `autoFocus: ${p.autoFocus.value ?? `<undefined> (default: ${D.autoFocus})`}`}
        onClick={() => Signal.toggle(p.autoFocus)}
      />
      <Dev.Button
        block
        label={() => `autoFocus: (increment number)`}
        onClick={() => {
          if (Is.bool(p.autoFocus.value)) p.autoFocus.value = -1;
          (p.autoFocus.value as number) += 1;
        }}
      />

      <hr />
      <Dev.Button
        block
        label={() => `scroll: ${p.scroll.value ?? `<undefined> (default: ${D.scroll})`}`}
        onClick={() => Signal.toggle(p.scroll)}
      />
      <Dev.Button
        block
        label={() => {
          const v = p.singleLine.value;
          return `singleLine: ${v ?? `<undefined> (default: ${D.singleLine})`}`;
        }}
        onClick={() => Signal.toggle(p.singleLine)}
      />

      <hr />
      <div className={Styles.title.class}>{'Samples:'}</div>
      {samplesButtons(debug)}

      <hr />
      <Dev.Button
        block
        label={() => `debug: ${p.debug.value}`}
        onClick={() => Signal.toggle(p.debug)}
      />
      <Dev.ObjectView
        name={'debug'}
        data={{ ...Signal.toObject(p), doc: p.doc.value?.current }}
        style={{ marginTop: 10 }}
      />
      <Dev.ObjectView
        name={'doc'}
        data={p.doc.value?.current}
        style={{ marginTop: 5 }}
        expand={0}
      />
    </div>
  );
};

export function samplesButtons(debug: DebugSignals) {
  const p = debug.props;

  const baseline = () => {
    if (!p.path.value) p.path.value = ['text'];
  };

  return (
    <React.Fragment>
      <Dev.Button
        block
        label={() => '- single-line'}
        onClick={() => {
          baseline();
          p.singleLine.value = true;
          p.scroll.value = false;
        }}
      />
      <Dev.Button
        block
        label={() => '- multi-line'}
        onClick={() => {
          baseline();
          p.singleLine.value = false;
          p.scroll.value = true;
        }}
      />
      <Dev.Button
        block
        label={() => `- long (lorem ipsum)`}
        onClick={() => {
          const doc = p.doc.value;
          const path = p.path.value;
          if (doc && path) doc.change((d) => Obj.Path.Mutate.set(d, path, Lorem.words(500)));
        }}
      />
    </React.Fragment>
  );
}
