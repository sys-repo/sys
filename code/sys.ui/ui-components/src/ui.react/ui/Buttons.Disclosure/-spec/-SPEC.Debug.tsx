import { Spec } from '../../-test.ui.ts';
import { Color, css, D, Dev, Is, LocalStorage, Signal, type t } from './common.ts';

type Storage = { theme: t.CommonTheme; debug: boolean };
type Direction = 'ltr' | 'rtl';
export type DebugSignals = ReturnType<ReturnType<typeof createOpening>>;

const defaults = {
  theme: 'Dark',
  debug: false,
  enabled: true,
  expanded: false,
  size: D.size,
  duration: D.duration,
  direction: 'ltr',
} as const;
const sizes = [14, 16, 18, 20, 22, 36] as const;

/**
 * Signals:
 */
export function createOpening() {
  const store = LocalStorage.immutable<Storage>(`dev:${D.displayName}`, {
    theme: defaults.theme,
    debug: defaults.debug,
  });
  const theme = Signal.create(store.current.theme);
  const debug = Signal.create(store.current.debug);
  const { attach } = Spec.attachments({
    shared() {
      store.change((d) => {
        d.theme = theme.value;
        d.debug = debug.value;
      });
    },
  });

  return () => {
    const props = {
      enabled: Signal.create<boolean>(defaults.enabled),
      expanded: Signal.create<boolean>(defaults.expanded),
      size: Signal.create<t.Pixels>(defaults.size),
      duration: Signal.create<t.Msecs | undefined>(defaults.duration),
      theme,
      debug,
    };
    const direction = Signal.create<Direction>(defaults.direction);
    function reset() {
      Signal.batch(() => {
        props.enabled.value = defaults.enabled;
        props.expanded.value = defaults.expanded;
        props.size.value = defaults.size;
        props.duration.value = defaults.duration;
        theme.value = defaults.theme;
        debug.value = defaults.debug;
        direction.value = defaults.direction;
      });
    }
    return {
      props,
      direction,
      listen: () => Signal.listen({ ...props, direction }, true),
      reset,
      attach,
    };
  };
}

/**
 * Component:
 */
export const Debug: t.FC<{ debug: DebugSignals }> = ({ debug }) => {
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
    <div className={styles.base.class}>
      <Dev.DebugPanel.Title>{D.name}</Dev.DebugPanel.Title>

      <Dev.Button
        block
        label={() => `theme: ${v.theme}`}
        onClick={() => Signal.cycle<t.CommonTheme>(p.theme, ['Light', 'Dark'])}
      />

      <Dev.Button block label={`enabled: ${v.enabled}`} onClick={() => Signal.toggle(p.enabled)} />
      <Dev.Button
        block
        label={`expanded: ${v.expanded}`}
        onClick={() => Signal.toggle(p.expanded)}
      />
      <Dev.Button
        block
        label={`duration: ${Is.number(v.duration) ? `${v.duration} ms` : '(undefined)'}`}
        onClick={() => Signal.cycle(p.duration, [undefined, 0, 100, D.duration, 400])}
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
      <Dev.Button
        block
        label={`direction: ${debug.direction.value.toUpperCase()}`}
        onClick={() => Signal.cycle(debug.direction, ['ltr', 'rtl'])}
      />
      <Dev.Button block label={() => `(reset)`} onClick={debug.reset} />
      <Dev.ObjectView name='props' data={v} expand={1} style={{ marginTop: 20 }} />
    </div>
  );
};
