import React from 'react';

import { Crdt } from '@sys/driver-automerge/web';
import { Spec } from '../../-test.ui.ts';
import { css, D, Dev, LocalStorage, Signal, type t } from './common.ts';

export type SampleDoc = { text?: string };
type P = t.TextPanelProps;
type Storage = Pick<P, 'theme' | 'debug' | 'label' | 'path' | 'scroll'> & { padding?: t.Pixels };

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
    debug: true,
    padding: 0,
    label: 'Description',
    path: ['text'],
    scroll: D.scroll,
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
    debug: s(snap.debug),
    theme: s(snap.theme),
    padding: s(snap.padding),
    label: s(snap.label),
    scroll: s(snap.scroll),

    doc: s<t.Crdt.Ref<SampleDoc>>(),
    path: s<P['path']>(snap.path),
  };
  const p = props;
  const { attach } = Spec.attachments({
    shared() {
      return Signal.effect(() => store.change(writePreferences));
    },
  });

  return { props, repo, listen, attach };

  function listen() {
    Signal.listen(props);
  }

  function writePreferences(draft: Storage) {
    draft.theme = p.theme.value;
    draft.debug = p.debug.value;
    draft.padding = p.padding.value;
    draft.label = p.label.value;
    draft.path = p.path.value;
    draft.scroll = p.scroll.value;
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
      <div className={Styles.title.class}>
        <div>{`${D.name}`}</div>
        <div>{'Persistent / CRDT'}</div>
      </div>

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
        label={() => `theme: ${p.theme.value ?? '<undefined>'}`}
        onClick={() => Signal.cycle<t.CommonTheme>(p.theme, ['Light', 'Dark'])}
      />
      <Dev.Button
        block
        label={() => `label: ${p.label.value ?? `<undefined> (default: ${D.label})`}`}
        onClick={() => Signal.cycle(p.label, [undefined, 'My Label', 'Description'])}
      />
      <Dev.Button
        block
        label={() => `padding: ${p.padding.value}`}
        onClick={() => Signal.cycle(p.padding, [0, 5, 15])}
      />
      <Dev.Button
        block
        label={() => `scroll: ${p.scroll.value}`}
        onClick={() => Signal.toggle(p.scroll)}
      />

      <hr />
      <Dev.Button
        block
        label={() => `debug: ${p.debug.value}`}
        onClick={() => Signal.toggle(p.debug)}
      />
      <Dev.ObjectView
        name={'debug'}
        data={Signal.toObject({ ...p, doc: p.doc.value?.current })}
        expand={1}
        style={{ marginTop: 10 }}
      />
    </div>
  );
};
