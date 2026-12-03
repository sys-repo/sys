import React from 'react';
import { SampleFactory } from '../../-sample.factory/mod.ts';
import { createUiRepo, Spec } from '../../ui/-test.ui.ts';

import { Crdt, css, D, Dev, LocalStorage, Obj, Signal, type t } from './common.ts';
import { createSignals } from '../mod.ts';

type P = t.SampleProps;
type Storage = Pick<P, 'theme' | 'debug'> & { debugMargin?: boolean };
const defaults: Storage = {
  theme: 'Dark',
  debug: false,
  debugMargin: false,
};

/**
 * Types:
 */
export type DebugProps = { debug: DebugSignals; style?: t.CssInput };
export type DebugSignals = Awaited<ReturnType<typeof createDebugSignals>>;

/**
 * Signals:
 */
export async function createDebugSignals() {
  const s = Signal.create;

  const store = LocalStorage.immutable<Storage>(`dev:${D.displayName}`, defaults);
  const snap = store.current;
  const repo = createUiRepo();

  const props = {
    debug: s(snap.debug),
    theme: s(snap.theme),
    debugMargin: s(snap.debugMargin),
    factory: s<t.Factory>(SampleFactory),
  };
  const signals = createSignals();
  const p = props;
  const { attach } = Spec.attachments({
    shared() {
      return Signal.effect(() => store.change(writePreferences));
    },
  });

  return { Crdt, props, repo, signals, listen, attach };

  function listen() {
    signals.listen();
    Signal.listen(props);
  }

  function writePreferences(draft: Storage) {
    draft.theme = p.theme.value;
    draft.debug = p.debug.value;
    draft.debugMargin = p.debugMargin.value;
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
  const signals = debug.signals;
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

      <hr />
      <Dev.Button
        block
        label={() => `debug: ${p.debug.value}`}
        onClick={() => Signal.toggle(p.debug)}
      />
      <Dev.Button
        block
        label={() => `margin: ${p.debugMargin.value}`}
        onClick={() => Signal.toggle(p.debugMargin)}
      />

      <Dev.Button
        block
        label={() => `tmp ( 🐷 )`}
        onClick={() => {
          const doc = signals.doc.value;
          doc?.change((d) => {
            // Obj.Path.Mutate.delete(d, ['foo.parsed1']);
          });
        }}
      />
      <Dev.Button
        block
        label={() => `(reset)`}
        onClick={() => {
          p.debug.value = defaults.debug;
          p.debugMargin.value = defaults.debugMargin;
          p.theme.value = defaults.theme;
        }}
      />

      <Dev.ObjectView
        name={'debug'}
        data={Signal.toObject(p)}
        expand={0}
        style={{ marginTop: 15 }}
      />
      <Dev.ObjectView
        name={'signals'}
        data={{
          ...Signal.toObject(signals),
          doc: Obj.truncateStrings(signals.doc.value?.current ?? {}),
        }}
        expand={['$']}
        style={{ marginTop: 5 }}
      />
    </div>
  );
};
