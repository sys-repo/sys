import React from 'react';
import { Spec } from '../../-test.ui.ts';
import {
  Color,
  css,
  D,
  Dev,
  Dispose,
  Keyboard,
  LocalStorage,
  Obj,
  Signal,
  type t,
} from './common.ts';

type Storage = {
  debug?: boolean;
  theme?: t.CommonTheme;
  textSubject?: string;
  textFooter?: string;
  overflow?: t.EditorPrompt.Overflow;
  maxLines?: number;
};
const defaults: Storage = {
  debug: false,
  theme: 'Dark',
  textSubject: 'hello world 👋',
  textFooter: `LLMs are mirrors that refract written thought`,
  overflow: D.overflow,
  maxLines: 3,
};

/**
 * Types:
 */
export type DebugProps = { debug: DebugSignals; style?: t.CssInput };
export type DebugSignals = ReturnType<typeof hostSignals>;
type Channel = 'subject' | 'footer';
type Preferences = { [K in keyof Required<Storage>]: t.Signal<Storage[K]> };
const harnessSelector = '[data-component="@sys/ui-dev:Harness"]';

/**
 * Signals:
 */
export async function createDebugSignals() {
  const s = Signal.create;
  const store = LocalStorage.immutable<Storage>(`dev:${D.displayName}`, defaults);
  const snap = store.current;

  const props = {
    debug: s(snap.debug),
    theme: s(snap.theme),
    textSubject: s(snap.textSubject),
    textFooter: s(snap.textFooter),
    overflow: s(snap.overflow),
    maxLines: s(snap.maxLines),
  };
  const p = props;
  const hosts = new WeakMap<t.DevCtx, DebugSignals>();
  const attached = new Set<DebugSignals>();
  const { attach } = Spec.attachments({
    shared() {
      return Dispose.stackWith((defer) => {
        defer(Signal.effect(() => store.change(writePreferences)));

        const escape = Keyboard.on('Escape', (e) => {
          if (e.event.stage !== 'Down' || e.event.code !== 'Escape') return;
          const footer = escapeTarget(attached);
          if (!footer) return;
          footer.focus();
          e.consume();
        });
        defer(() => escape.dispose());
      }).dispose;
    },
  });

  function writePreferences(draft: Storage) {
    draft.theme = p.theme.value;
    draft.debug = p.debug.value;
    draft.textSubject = p.textSubject.value;
    draft.textFooter = p.textFooter.value;
    draft.overflow = p.overflow.value;
    draft.maxLines = p.maxLines.value;
  }

  function host(ctx: t.DevCtx) {
    let debug = hosts.get(ctx);
    if (!debug) {
      debug = hostSignals(props);
      hosts.set(ctx, debug);
    }
    return debug;
  }

  function activate(debug: DebugSignals) {
    attached.add(debug);
    return () => void (attached.delete(debug));
  }

  return { props, host, attach, activate };
}

function hostSignals(preferences: Preferences) {
  const s = Signal.create;
  // Debug reset clears the binding signals, not React's mounted-editor identity.
  const mounted: Partial<Record<Channel, t.Monaco.Editor>> = {};
  const props = {
    ...preferences,
    stateSubject: s<t.EditorPrompt.State>(),
    stateFooter: s<t.EditorPrompt.State>(),
    editorSubject: s<t.Monaco.Editor>(),
    editorFooter: s<t.Monaco.Editor>(),
  };

  function listen() {
    Signal.listen(props, true);
  }

  function reset() {
    Signal.walk(props, (e) => e.mutate(Obj.Path.get(defaults, e.path)));
  }

  function mount(channel: Channel, editor: t.Monaco.Editor) {
    mounted[channel] = editor;
    editorSignal(channel).value = editor;
  }

  function unmount(channel: Channel, editor: t.Monaco.Editor) {
    if (mounted[channel] !== editor) return;
    delete mounted[channel];
    editorSignal(channel).value = undefined;
    const state = channel === 'subject' ? props.stateSubject : props.stateFooter;
    state.value = undefined;
  }

  function editorSignal(channel: Channel) {
    return channel === 'subject' ? props.editorSubject : props.editorFooter;
  }

  return {
    props,
    listen,
    reset,
    mount,
    unmount,
    get footer() {
      return mounted.footer;
    },
  };
}

function escapeTarget(attached: ReadonlySet<DebugSignals>) {
  const eligible = [...attached].flatMap(({ footer }) => {
    const node = footer?.getDomNode();
    if (!footer || !node?.isConnected) return [];
    return [{ footer, node }];
  });
  if (eligible.length === 1) return eligible[0]?.footer;
  // Resolve focus against the full harness, including its debug panel.
  return eligible.find(({ node }) => {
    const host = node.closest(harnessSelector);
    return host && node.ownerDocument.activeElement?.closest(harnessSelector) === host;
  })?.footer;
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

      <Dev.Button
        block
        label={() => `overflow: ${p.overflow.value}`}
        onClick={() => {
          Signal.cycle<t.EditorPrompt.Overflow>(p.overflow, ['clamp', 'scroll']);
        }}
      />

      <hr />
      <Dev.Button
        block
        label={() => `max-lines: ${p.maxLines.value}`}
        onClick={() => Signal.cycle<number>(p.maxLines, [2, 3, 5, 10])}
      />
      <Dev.Button
        block
        label={() => `to: → single-line`}
        onClick={() => {
          p.maxLines.value = 1;
          p.overflow.value = 'clamp';
        }}
      />

      <hr />
      <Dev.Button block label={() => `debug: ${v.debug}`} onClick={() => Signal.toggle(p.debug)} />
      <Dev.Button block label={() => `(reset)`} onClick={debug.reset} />
      <Dev.ObjectView name={'debug'} data={v} expand={0} style={{ marginTop: 20 }} />
      <Dev.ObjectView
        name={'state'}
        data={{ subject: v.stateSubject, footer: v.stateFooter }}
        style={{ marginTop: 6 }}
        expand={1}
      />
    </div>
  );
};
