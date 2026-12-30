import type React from 'react';
import { actionLabel } from '../u.actions.ts';
import { Fixtures } from './-u.fixtures.ts';
import { SpecLink } from './-ui.Links.tsx';
import { ViewPicker } from './-ui.ViewPicker.tsx';
import {
  Color,
  css,
  D,
  Dev,
  EventsView,
  LocalStorage,
  Signal,
  slug,
  STORAGE_KEY,
  type t,
} from './common.ts';

type P = t.Passkey.Props;
type Storage = Pick<P, 'debug' | 'theme'>;
const defaults: Storage = {
  debug: D.debug,
  theme: 'Dark',
};
const CALLBACK_LIMIT = 32;

/**
 * Types:
 */
export type DebugProps = { debug: DebugSignals; style?: t.Style.Input };
export type DebugSignals = ReturnType<typeof createDebugSignals>;

/**
 * Signals:
 * Theme/debug persist; fixtures, callbacks, and section display remain ephemeral.
 */
export function createDebugSignals() {
  const s = Signal.create;
  const store = LocalStorage.immutable<Storage>(STORAGE_KEY.DEV, defaults);
  const snap = store.current;

  const props = {
    debug: s(snap.debug),
    theme: s(snap.theme),
    fixture: s<t.PasskeyFixture>(Fixtures[0]),
    callbacksEnabled: s(true),
    view: s<t.Passkey.View>(D.view),
    sections: s<t.Passkey.Sections>(D.sections),
    callbackHistory: s<t.PasskeyCallbackHistory>({ items: [], total: 0 }),
  };
  const p = props;

  const actions = {
    onCreateAccount: () => capture('create-account'),
    onSignIn: () => capture('sign-in'),
    onAddPasskey: () => capture('add-passkey'),
    onSignOut: () => capture('sign-out'),
  } satisfies Pick<t.Passkey.Props, 'onCreateAccount' | 'onSignIn' | 'onAddPasskey' | 'onSignOut'>;

  function listen() {
    Signal.listen(props, true);
  }

  function capture(action: t.Passkey.Action) {
    const { items, total } = p.callbackHistory.value;
    // A new call must not inherit the identity of the call it evicts.
    let id = slug();
    while (items.some((item) => item.id === id)) id = slug();
    const retained = items.length < CALLBACK_LIMIT ? items : items.slice(1);
    p.callbackHistory.value = { items: [...retained, { id, kind: action }], total: total + 1 };
  }

  function select(fixture: t.PasskeyFixture) {
    p.fixture.value = fixture;
    p.callbackHistory.value = { items: [], total: 0 };
  }

  function reset() {
    p.theme.value = defaults.theme;
    p.debug.value = defaults.debug;
    p.callbacksEnabled.value = true;
    p.view.value = D.view;
    p.sections.value = D.sections;
    select(Fixtures[0]);
  }

  const dispose = Signal.effect(() => {
    store.change((d) => {
      d.theme = p.theme.value;
      d.debug = p.debug.value;
    });
  });

  const api = {
    props,
    listen,
    reset,
    actions,
    select,
    dispose,
  };
  return api;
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
  const { items: calls, total } = v.callbackHistory;
  const latest = calls.at(-1);
  Signal.useRedrawEffect(debug.listen);

  const items = Fixtures.map((fixture) => ({
    id: fixture.id,
    label: fixture.label,
    onActivate: () => debug.select(fixture),
  }));

  /**
   * Render:
   */
  const theme = Color.theme();
  const styles = {
    base: css({ color: theme.fg }),
    status: css({ position: 'absolute', Size: 1, overflow: 'hidden', clipPath: 'inset(50%)' }),
  };

  return (
    <div className={css(styles.base, props.style).class}>
      <div className={Styles.title.class}>
        <div>{D.name}</div>
        <div>View (Pure)</div>
      </div>
      <hr />
      <Dev.Button
        block
        label={() => `theme: ${v.theme ?? '(undefined)'}`}
        onClick={() => Signal.cycle<t.CommonTheme>(p.theme, ['Light', 'Dark'])}
      />

      <hr />
      <Dev.DebugPanel.Title detail='(Simulated)'>Property States</Dev.DebugPanel.Title>
      <Dev.List theme={theme.name} selected={v.fixture.id} items={items} />
      <hr />
      <div className={Styles.title.class}>Action callbacks</div>
      <Dev.Button
        block
        label={() => v.callbacksEnabled ? 'Disable callbacks' : 'Enable callbacks'}
        onClick={() => Signal.toggle(p.callbacksEnabled)}
      />
      <EventsView.UI
        theme={theme.name}
        style={{ marginTop: 8, marginInlineStart: '15px', marginInlineEnd: '20px' }}
        items={calls}
        tail={5}
        copy
        labels={{
          latest: 'Last called',
          events: v.callbacksEnabled ? 'Callbacks: supplied' : 'Callbacks: not supplied',
        }}
        getOccurrenceKey={(event) => event.id}
        renderItem={(event) => actionLabel(event.kind)}
      />
      <span
        role='status'
        aria-label='Latest callback'
        aria-atomic='true'
        className={styles.status.class}
      >
        {latest && `Call ${total}: ${actionLabel(latest.kind)}`}
      </span>

      <hr />
      <div className={Styles.title.class}>
        <div>Presentation</div>
        <div>(View)</div>
      </div>
      <ViewPicker
        view={v.view}
        theme={theme.name}
        style={v.view === 'panel' ? { marginBottom: 8 } : undefined}
        onSelect={(view) => p.view.value = view}
      />
      {v.view === 'panel' && (['actions', 'status', 'context'] as const).map((name) => {
        return (
          <Dev.Button
            key={name}
            block
            label={() => `show ${name}: ${v.sections[name] ?? D.sections[name]}`}
            onClick={() => {
              p.sections.value = {
                ...p.sections.value,
                [name]: !(p.sections.value[name] ?? D.sections[name]),
              };
            }}
          />
        );
      })}

      <hr />
      <Dev.Button block label={() => `debug: ${v.debug}`} onClick={() => Signal.toggle(p.debug)} />
      <SpecLink to='sample' />
      <Dev.Button block label={() => `(reset)`} onClick={debug.reset} />
      <Dev.ObjectView name='debug' data={v} expand={0} style={{ marginTop: 20 }} />
    </div>
  );
};
