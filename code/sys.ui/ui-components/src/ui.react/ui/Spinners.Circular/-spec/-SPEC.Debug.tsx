import { Spec } from '../../-test.ui.ts';
import { Color, css, D, Dev, LocalStorage, Signal, type t } from './common.ts';

type Props = t.CircularSpinner.Props;
type Storage = Pick<Props, 'theme'>;
export type DebugProps = { debug: DebugSignals; style?: t.Style.Input };
export type DebugSignals = ReturnType<typeof createDebugSignals>;

const defaults: Storage = {};
const diameters = [D.micro.maxDiameter, 16, 20, D.diameter, 32, 64] as const;

/** Persist the selected theme while the specimen is attached. */
export function createDebugSignals() {
  const store = LocalStorage.immutable<Storage>(`dev:${D.displayName}`, defaults);
  const snap = store.current;
  const props = {
    theme: Signal.create<Props['theme']>(snap.theme),
    diameter: Signal.create<t.Pixels>(D.diameter),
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

  function reset() {
    Signal.batch(() => {
      props.theme.value = defaults.theme;
      props.diameter.value = D.diameter;
    });
  }

  return { props, listen, reset, attach };
}

const title = css({ fontWeight: 'bold', marginBottom: 4 });

/** Inspect the spinner props and preview the diameter samples. */
export const Debug: t.FC<DebugProps> = (props) => {
  const { debug, style } = props;
  const p = debug.props;
  const v = Signal.toObject(p);
  Signal.useRedrawEffect(debug.listen);

  const theme = Color.theme();
  return (
    <div className={css({ color: theme.fg }, style).class}>
      <div className={title.class}>{D.name}</div>
      <Dev.Button
        block
        label={() => `theme: ${v.theme ?? '(undefined)'}`}
        onClick={() => Signal.cycle<Props['theme']>(p.theme, [undefined, 'Light', 'Dark'])}
      />
      <hr />
      <div className={title.class}>Sample States</div>
      <Dev.List
        theme={theme.name}
        selected={String(v.diameter)}
        items={diameters.map((diameter) => ({
          id: String(diameter),
          label: `${diameter}px${diameter === D.diameter ? ' (default)' : ''}`,
          onActivate: () => p.diameter.value = diameter,
        }))}
      />
      <hr />
      <Dev.Button block label={() => '(reset)'} onClick={debug.reset} />
      <Dev.ObjectView name='props' data={v} expand={1} style={{ marginTop: 20 }} />
    </div>
  );
};
