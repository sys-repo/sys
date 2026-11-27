import React from 'react';

import { spawnUiRepoWorker, Spec } from '../../-test.ui.ts';
import { Repo } from '../../ui.Repo/mod.ts';
import { css, D, Dev, Is, LocalStorage, Obj, Rx, Signal, STORAGE_KEY, type t } from './common.ts';

type Doc = { count?: number };
type P = t.DocumentId.Props;

export const sampleUrlFactory: t.DocumentId.Url.Factory = (e) => {
  const url = new URL(location.href);
  url.searchParams.set('my-key', e.docId);
  console.info('⚡️ SAMPLE URL FACTORY:', e, url.href);
  return url.href;
};

/**
 * Types:
 */
export type DebugProps = { debug: DebugSignals; style?: t.CssInput };
export type DebugSignals = Awaited<ReturnType<typeof createDebugSignals>>;
type Storage = {
  controlled?: boolean;
  passRepo?: boolean;
  url?: boolean | 'ƒ';
  urlKey?: string;
  storageKey?: string;
  readOnly?: boolean;
} & Pick<P, 'theme' | 'label' | 'placeholder' | 'autoFocus' | 'enabled'>;

const defaults: Storage = {
  theme: 'Dark',
  autoFocus: D.autoFocus,
  enabled: D.enabled,
  readOnly: D.readOnly,
  passRepo: true,
  controlled: true,
  url: true,
  urlKey: D.urlKey,
  storageKey: `${STORAGE_KEY.DEV}-input`,
};

/**
 * Signals:
 */
export async function createDebugSignals() {
  const s = Signal.create;

  const store = LocalStorage.immutable<Storage>(STORAGE_KEY.DEV, defaults);
  const snap = store.current;
  const repo = await spawnUiRepoWorker();

  const props = {
    redraw: s(0),
    debug: s(false),
    theme: s(snap.theme),
    passRepo: s(snap.passRepo),
    controlled: s(snap.controlled),
    storageKey: s(snap.storageKey),

    textbox: s<string | undefined>(),
    doc: s<t.CrdtRef<Doc>>(),
    path: s<t.ObjectPath>(),

    label: s(snap.label),
    placeholder: s(snap.placeholder),
    autoFocus: s(snap.autoFocus),
    enabled: s(snap.enabled),
    readOnly: s(snap.readOnly),

    urlKey: s(snap.urlKey),
    url: s<t.DocumentId.Hook.Args['url']>(snap.url === 'ƒ' ? sampleUrlFactory : snap.url),
  };
  const p = props;
  const { attach } = Spec.attachments({
    shared() {
      using effects = new DisposableStack();
      effects.defer(Signal.effect(() => {
        store.change((d) => {
          d.theme = p.theme.value;
          d.label = p.label.value;
          d.placeholder = p.placeholder.value;
          d.autoFocus = p.autoFocus.value;
          d.passRepo = p.passRepo.value;
          d.enabled = p.enabled.value;
          d.readOnly = p.readOnly.value;
          d.controlled = p.controlled.value;
          d.storageKey = p.storageKey.value;

          const url = p.url.value;
          d.url = Is.func(url) ? 'ƒ' : url;
          d.urlKey = p.urlKey.value;
        });
      }));
      effects.defer(Signal.effect(() => {
        const doc = p.doc.value;
        if (Is.nil(doc)) return;

        using observer = new DisposableStack();
        const events = doc.events();
        // Unsubscribe before completing the event lease: debounce flushes on completion.
        observer.defer(() => events.dispose());
        const sub = events.$.pipe(Rx.debounceTime(50)).subscribe(redraw);
        observer.defer(() => sub.unsubscribe());
        const owned = observer.move();
        return () => owned.dispose();
      }));
      const owned = effects.move();
      return () => owned.dispose();
    },
  });

  function listen() {
    Signal.listen(props, true);
  }

  function reset() {
    Signal.walk(p, (e) => e.mutate(Obj.Path.get(defaults, e.path)));
  }

  function redraw() {
    p.redraw.value += 1;
  }

  return { props, repo, listen, reset, attach };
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
  const repo = debug.repo;
  const p = debug.props;
  const v = Signal.toObject(p);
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
        label={() => `label: ${p.label.value ?? `<undefined>`}`}
        onClick={() => Signal.cycle(p.label, [undefined, 'My Descriptive Label', 'Description'])}
      />
      <Dev.Button
        block
        label={() => {
          const v = p.placeholder.value;
          return `placeholder: ${Is.string(v) ? v || '""' : `<undefined> (default)`}`;
        }}
        onClick={() => Signal.cycle(p.placeholder, [undefined, 'My Placeholder', ''])}
      />
      <Dev.Button
        block
        label={() => `autoFocus: ${p.autoFocus.value ?? `<undefined>`}`}
        onClick={() => Signal.toggle(p.autoFocus)}
      />
      <Dev.Button
        block
        label={() => `enabled: ${p.enabled.value ?? `<undefined>`}`}
        onClick={() => Signal.toggle(p.enabled)}
      />
      <Dev.Button
        block
        label={() => `readOnly: ${p.readOnly.value ?? `<undefined>`}`}
        onClick={() => Signal.toggle(p.readOnly)}
      />

      <hr />
      <Dev.Button
        block
        label={() => `url: ${Is.func(p.url.value) ? 'ƒ' : p.url.value}`}
        onClick={() => Signal.cycle(p.url, [true, false, sampleUrlFactory])}
      />
      <Dev.Button
        block
        label={() => `urlKey: ${p.urlKey.value ?? `<undefined> (default: ${D.urlKey})`}`}
        onClick={() => Signal.cycle(p.urlKey, [D.urlKey, 'my-key', undefined])}
      />

      <hr />
      <Dev.Button block label={() => `(reset)`} onClick={() => debug.reset()} />
      <Dev.Button
        block
        label={() => `debug: ${p.debug.value}`}
        onClick={() => Signal.toggle(p.debug)}
      />
      <Dev.Button
        block
        label={() => {
          const v = Boolean(p.controlled.value);
          return `controlled: ${v} 🌳 toggle → ${!v} (reload)`;
        }}
        onClick={() => {
          Signal.toggle(p.controlled);
          location.reload();
        }}
      />
      <Dev.Button
        block
        label={() => `pass repo: ${p.passRepo.value}`}
        onClick={() => Signal.toggle(p.passRepo)}
      />
      <Dev.Button
        block
        label={() => {
          const v = p.storageKey.value;
          return `local-storage (key): ${v ? `"${v}"` : '(none)'}`;
        }}
        onClick={() => {
          const s = p.storageKey;
          s.value = s.value ? undefined : defaults.storageKey!;
        }}
      />

      <hr />
      <Dev.Button
        block
        label={() => `change: count++`}
        onClick={() => p.doc.value?.change((d) => (d.count = (d.count ?? 0) + 1))}
      />
      <Dev.Button
        block
        label={() => `change: count--`}
        onClick={() => p.doc.value?.change((d) => (d.count = (d.count ?? 0) - 1))}
      />

      <hr />
      <Dev.ObjectView name={'debug'} data={wrangle.data(debug)} style={{ marginTop: 10 }} />
      <Dev.ObjectView name={'path'} data={p.path.value ?? []} style={{ marginTop: 5 }} />
      <Dev.ObjectView
        name={v.doc ? `doc(${v.doc.id.slice(-5)})` : 'doc'}
        data={Obj.truncateStrings(v.doc?.current)}
        style={{ marginTop: 5 }}
      />

      <hr />
      <Repo.Info repo={repo} style={{ MarginX: [20], marginTop: 40 }} />
    </div>
  );
};

/**
 * Helpers:
 */
const wrangle = {
  data(debug: DebugSignals) {
    const p = debug.props;
    const doc = p.doc.value;
    return Signal.toObject({ ...p, doc: doc?.current });
  },
} as const;
