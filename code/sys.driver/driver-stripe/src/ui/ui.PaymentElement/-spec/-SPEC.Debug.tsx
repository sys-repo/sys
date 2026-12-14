import React from 'react';
import { Spec } from '../../-test.ui.ts';
import { readRuntimeConfig } from './-u.runtimeSession.ts';
import { Color, css, D, Dev, LocalStorage, Obj, Signal, type t } from './common.ts';

type P = t.PaymentElement.Props;
type Storage = Pick<P, 'debug' | 'theme'> & { loadSession?: boolean };
const defaults: Storage = {
  debug: false,
  theme: 'Dark',
  loadSession: true,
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
  const store = LocalStorage.immutable<Storage>(`dev:${D.displayName}:runtime-session`, defaults);
  const snap = store.current;

  const props = {
    debug: s(snap.debug),
    theme: s(snap.theme),
    loadSession: s(snap.loadSession),
  };
  const p = props;
  const { attach } = Spec.attachments({
    shared() {
      return Signal.effect(() => store.change(writePreferences));
    },
  });

  return { props, attach, listen, reset };

  function listen() {
    Signal.listen(props, true);
  }

  function reset() {
    Signal.walk(p, (e) => e.mutate(Obj.Path.get(defaults, e.path)));
  }

  function writePreferences(draft: Storage) {
    draft.theme = p.theme.value;
    draft.debug = p.debug.value;
    draft.loadSession = p.loadSession.value;
  }
}

const Styles = {
  title: css({
    fontWeight: 'bold',
    marginBottom: 4,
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
  const v = Signal.toObject(p);
  Signal.useRedrawEffect(debug.listen);

  /**
   * Render:
   */
  const theme = Color.theme();
  const styles = {
    base: css({ color: theme.fg }),
    vcenter: css({ display: 'flex', alignItems: 'center', gap: 6 }),
  };

  return (
    <div className={css(styles.base, props.style).class}>
      <div className={Styles.title.class}>{D.name}</div>

      <Dev.Button
        block
        label={() => `theme: ${v.theme ?? '(undefined)'}`}
        onClick={() => Signal.cycle<t.CommonTheme>(p.theme, ['Light', 'Dark'])}
      />

      <hr />
      <Dev.Button block label={() => `debug: ${v.debug}`} onClick={() => Signal.toggle(p.debug)} />
      <Dev.Button
        block
        label={() => `runtime session: ${p.loadSession.value ? 'enabled' : 'disabled'}`}
        onClick={() => Signal.toggle(p.loadSession)}
      />
      <Dev.Button block label={() => `(reset)`} onClick={debug.reset} />
      <Dev.ObjectView name={'debug'} data={v} expand={0} style={{ marginTop: 20 }} />
      <Dev.ObjectView
        name={'runtime'}
        data={Obj.truncateStrings(readRuntimeConfig(), 80)}
        style={{ marginTop: 6 }}
        expand={0}
      />
    </div>
  );
};
