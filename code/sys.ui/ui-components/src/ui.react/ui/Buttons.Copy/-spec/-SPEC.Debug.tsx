import { Spec } from '../../-test.ui.ts';
import { Color, css, D, Dev, LocalStorage, Signal, type t } from './common.ts';

type Storage = { theme: t.CommonTheme; debug: boolean };
const defaults: Storage = { theme: 'Dark', debug: false };
const sizes = [14, 16, 18, 20, 22, 36] as const;

/**
 * Types:
 */
export type DebugProps = { debug: DebugSignals; style?: t.Style.Input };
export type DebugSignals = ReturnType<typeof createDebugSignals>;

/**
 * Signals:
 */
export function createDebugSignals() {
  const store = LocalStorage.immutable<Storage>(`dev:${D.displayName}`, defaults);
  const snap = store.current;
  const props = {
    debug: Signal.create(snap.debug),
    theme: Signal.create(snap.theme),
    size: Signal.create<t.Pixels>(D.size),
  };
  const { attach } = Spec.attachments({
    shared() {
      store.change((d) => {
        d.theme = props.theme.value;
        d.debug = props.debug.value;
      });
    },
  });

  function listen() {
    Signal.listen(props, true);
  }

  function reset() {
    Signal.batch(() => {
      props.debug.value = defaults.debug;
      props.theme.value = defaults.theme;
      props.size.value = D.size;
    });
  }

  return { props, listen, reset, attach };
}

/**
 * Component:
 */
export const Debug: t.FC<DebugProps> = (props) => {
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
  };

  return (
    <div className={css(styles.base, props.style).class}>
      <Dev.DebugPanel.Title>{D.name}</Dev.DebugPanel.Title>

      <Dev.Button
        block
        label={() => `theme: ${v.theme}`}
        onClick={() => Signal.cycle(p.theme, ['Light', 'Dark'])}
      />

      <hr />
      <Dev.DebugPanel.Caption>Size</Dev.DebugPanel.Caption>
      <Dev.List
        theme={theme.name}
        columns={3}
        selected={String(v.size)}
        items={sizes.map((size) => ({
          id: String(size),
          label: `${size}px`,
          onActivate: () => (p.size.value = size),
        }))}
      />

      <hr />
      <Dev.Button block label={() => `debug: ${v.debug}`} onClick={() => Signal.toggle(p.debug)} />
      <Dev.Button block label={() => `(reset)`} onClick={debug.reset} />
      <Dev.ObjectView name='debug' data={v} expand={0} style={{ marginTop: 20 }} />
    </div>
  );
};
