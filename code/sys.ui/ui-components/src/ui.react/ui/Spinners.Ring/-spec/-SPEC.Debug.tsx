import { Spec } from '../../-test.ui.ts';
import { Color, css, D, Dev, LocalStorage, Signal, STORAGE_KEY, type t } from './common.ts';

type Props = t.RingSpinner.Props;
type Storage = Pick<Props, 'theme'>;
const defaults: Storage = { theme: 'Dark' };
const samples: readonly { id: t.RingSample; label: string }[] = [
  { id: 'standalone', label: 'Default ring' },
  { id: 'track-only', label: 'Track only' },
  { id: 'paint', label: 'Custom paint' },
  { id: 'comparison', label: 'Comparison' },
];

/**
 * Types:
 */
export type DebugProps = { debug: DebugSignals; style?: t.Style.Input };
export type DebugSignals = ReturnType<typeof createDebugSignals>;

/**
 * Persist theme only; sample controls are local to the open specimen.
 */
export function createDebugSignals() {
  const store = LocalStorage.immutable<Storage>(STORAGE_KEY.DEV, defaults);
  const props = {
    theme: Signal.create(store.current.theme),
    diameter: Signal.create<t.Pixels>(D.geometry.diameter),
    thickness: Signal.create<Props['thickness']>(undefined),
    arc: Signal.create<Props['arc']>(undefined),
    view: Signal.create<t.RingView>('standalone'),
  };
  const { attach } = Spec.attachments({
    shared() {
      store.change((d) => {
        d.theme = props.theme.value;
      });
    },
  });

  function listen() {
    Signal.listen(props, true);
  }

  function selectSample(sample: t.RingSample) {
    Signal.batch(() => {
      if (sample === 'standalone' || sample === 'track-only') {
        props.view.value = 'standalone';
        props.arc.value = sample === 'track-only' ? false : undefined;
        if (sample === 'standalone') {
          props.diameter.value = D.geometry.diameter;
          props.thickness.value = undefined;
        }
      } else {
        props.view.value = sample;
        if (sample === 'paint') props.diameter.value = 40;
      }
    });
  }

  function reset() {
    Signal.batch(() => {
      props.theme.value = defaults.theme;
      props.diameter.value = D.geometry.diameter;
      props.thickness.value = undefined;
      props.arc.value = undefined;
      props.view.value = 'standalone';
    });
  }

  return { props, selectSample, listen, reset, attach };
}

const Styles = {
  title: css({ fontWeight: 'bold', marginBottom: 4 }),
};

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
  const selected = v.view === 'standalone' && v.arc === false ? 'track-only' : v.view;
  const styles = {
    base: css({ color: theme.fg }),
  };

  return (
    <div className={css(styles.base, props.style).class}>
      <div className={Styles.title.class}>{D.name}</div>

      <Dev.Button
        block
        label={() => `theme: ${v.theme ?? '(undefined)'}`}
        onClick={() => Signal.cycle<t.CommonTheme>(p.theme, ['Light', 'Dark'])}
      />

      {v.view !== 'comparison' && (
        <>
          <Dev.Button
            block
            label={() => `diameter: ${v.diameter}`}
            onClick={() => Signal.cycle(p.diameter, [12, D.geometry.diameter, 40, 82])}
          />
          <Dev.Button
            block
            label={() => `thickness: ${v.thickness ?? '(undefined)'}`}
            onClick={() => Signal.cycle(p.thickness, [undefined, 1, 3, 5])}
          />
        </>
      )}
      <Dev.Button
        block
        label={() => `arc: ${v.arc ?? '(undefined)'}`}
        onClick={() => Signal.cycle(p.arc, [undefined, false, true])}
      />

      <hr />
      <div className={Styles.title.class}>Samples</div>
      <Dev.List
        theme={theme.name}
        selected={selected}
        items={samples.map(({ id, label }) => ({
          id,
          label,
          onActivate: () => debug.selectSample(id),
        }))}
      />

      <hr />
      <Dev.Button block label={() => '(reset)'} onClick={debug.reset} />
      <Dev.ObjectView name='debug' data={v} expand={0} style={{ marginTop: 20 }} />
    </div>
  );
};
