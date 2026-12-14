import { Spec } from '../../-test.ui.ts';
import { IconButtons } from '../mod.ts';
import { Color, css, D, Dev, LocalStorage, Obj, Signal, type t } from './common.ts';

type Storage = { theme: t.CommonTheme; debug: boolean };
type Sample = keyof t.ButtonsIcons.Lib;
const defaults: Storage = { theme: 'Dark', debug: false };
const defaultSample: Sample = 'Close';

/**
 * Types:
 */
export type DebugProps = { debug: DebugSignals; style?: t.Style.Input };
export type DebugSignals = ReturnType<ReturnType<typeof createOpening>>;

/**
 * Theme and debug are shared preferences; the chosen icon belongs to each opening.
 */
export function createOpening() {
  const store = LocalStorage.immutable<Storage>(`dev:${D.displayName}`, defaults);
  const snap = store.current;
  const theme = Signal.create(snap.theme ?? defaults.theme);
  const debug = Signal.create(snap.debug ?? defaults.debug);
  const { attach } = Spec.attachments({
    shared() {
      store.change((d) => {
        d.theme = theme.value;
        d.debug = debug.value;
      });
    },
  });

  return () => {
    const show = Signal.create<Sample>(defaultSample);
    const props = { theme, debug, show };

    function listen() {
      Signal.listen(props, true);
    }

    function reset() {
      Signal.batch(() => {
        theme.value = defaults.theme;
        debug.value = defaults.debug;
        show.value = defaultSample;
      });
    }

    return { props, listen, reset, attach };
  };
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
      <Dev.List
        theme={theme.name}
        columns={1}
        selected={v.show}
        items={Obj.keys(IconButtons).map((id) => ({
          id,
          label: id,
          onActivate: () => (p.show.value = id),
        }))}
      />

      <hr />
      <Dev.Button block label={() => `debug: ${v.debug}`} onClick={() => Signal.toggle(p.debug)} />
      <Dev.Button block label={() => `(reset)`} onClick={debug.reset} />
      <Dev.ObjectView name='debug' data={v} expand={0} style={{ marginTop: 20 }} />
    </div>
  );
};
