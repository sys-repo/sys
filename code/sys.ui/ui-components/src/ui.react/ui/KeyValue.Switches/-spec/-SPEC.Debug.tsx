import type React from 'react';
import { Spec } from '../../-test.ui.ts';
import { Color, css, D, Dev, LocalStorage, Signal, STORAGE_KEY, type t } from './common.ts';
import { CursorDebug } from '../../KeyValue/-spec/mod.ts';
import { Switches } from '../mod.ts';
import { SAMPLE, type SampleKind, type SampleValues } from './-samples.tsx';

type Storage = {
  debug: boolean;
  theme: t.CommonTheme;
  enabled: boolean;
  reorder: boolean;
  cursorEnabled: boolean;
  cursorArrival: t.KeyValue.Cursor.Arrival;
  sample?: SampleKind;
  values?: SampleValues;
};

const defaults: Storage = {
  debug: false,
  theme: 'Dark',
  enabled: true,
  reorder: true,
  cursorEnabled: true,
  cursorArrival: 'flash',
  sample: 'basic',
  values: { ...SAMPLE.defaultValues },
};
const samples = ['basic', 'mixed', 'grouped'] as const satisfies readonly SampleKind[];

/**
 * Debug component props.
 */
export type DebugProps = { debug: DebugSignals; style?: t.Style.Input };

/**
 * Debug signal bundle.
 */
export type DebugSignals = ReturnType<typeof createDebugSignals>;

/**
 * Create the debug harness signals.
 */
export function createDebugSignals() {
  const s = Signal.create;
  const store = LocalStorage.immutable<Storage>(STORAGE_KEY.DEV, defaults);
  const snap = store.current;

  const props = {
    debug: s(snap.debug),
    theme: s(snap.theme),
    enabled: s(snap.enabled ?? true),
    reorder: s(snap.reorder ?? defaults.reorder),
    cursor: {
      enabled: s(snap.cursorEnabled ?? defaults.cursorEnabled),
      arrival: s(CursorDebug.toArrival(snap.cursorArrival ?? defaults.cursorArrival)),
      model: s<t.KeyValue.Cursor.Model>({}),
    },
    sample: s(snap.sample),
    items: s<t.KeyValueSwitches.Item[]>(SAMPLE.source(snap.sample)),
    values: s<SampleValues>({ ...SAMPLE.defaultValues, ...(snap.values ?? {}) }),
  };
  const p = props;
  const { attach } = Spec.attachments({
    shared() {
      store.change((d) => {
        d.theme = p.theme.value;
        d.debug = p.debug.value;
        d.enabled = p.enabled.value;
        d.reorder = p.reorder.value;
        d.cursorEnabled = p.cursor.enabled.value;
        d.cursorArrival = p.cursor.arrival.value;
        d.sample = p.sample.value;
        d.values = p.values.value;
      });
    },
  });

  function listen() {
    Signal.listen(props, true);
  }

  function reset() {
    p.debug.value = defaults.debug;
    p.theme.value = defaults.theme;
    p.enabled.value = defaults.enabled;
    p.reorder.value = defaults.reorder;
    p.cursor.enabled.value = defaults.cursorEnabled;
    p.cursor.arrival.value = defaults.cursorArrival;
    p.cursor.model.value = {};
    p.sample.value = defaults.sample;
    p.items.value = SAMPLE.source(defaults.sample);
    p.values.value = { ...SAMPLE.defaultValues };
  }

  return { props, listen, reset, attach };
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
 * Debug controls for the KeyValue.Switches spec.
 */
export const Debug: React.FC<DebugProps> = (props) => {
  const { debug } = props;
  const p = debug.props;
  const v = Signal.toObject(p);
  Signal.useRedrawEffect(debug.listen);

  const selectSample = (sample: SampleKind) => {
    p.cursor.model.value = {};
    p.sample.value = sample;
    p.items.value = SAMPLE.source(sample);
  };

  // Render.
  const theme = Color.theme();
  const styles = {
    base: css({ color: theme.fg }),
  };
  const extraSteps = v.enabled
    ? [{ gesture: 'Space', text: 'toggles the current switch if enabled.' }]
    : undefined;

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
        label={() => `enabled: ${v.enabled}`}
        onClick={() => Signal.toggle(p.enabled)}
      />
      <Dev.Button
        block
        label={() => `reorder: ${v.reorder}`}
        onClick={() => Signal.toggle(p.reorder)}
      />
      <CursorDebug.ToggleButton enabled={p.cursor.enabled} model={p.cursor.model} />
      {v.cursor.enabled && <CursorDebug.ArrivalButton arrival={p.cursor.arrival} />}

      <hr />
      <div className={Styles.title.class}>Samples</div>
      <Dev.List
        theme={theme.name}
        columns={1}
        style={{ marginBottom: v.cursor.enabled ? 16 : 0 }}
        selected={v.sample ?? defaults.sample}
        items={samples.map((id) => ({ id, label: id, onActivate: () => selectSample(id) }))}
      />
      {v.cursor.enabled && (
        <CursorDebug.Help
          theme={theme.name}
          items={Switches.toItems(v.items)}
          current={v.cursor.model.current}
          reorder={v.enabled && v.reorder}
          extraSteps={extraSteps}
        />
      )}

      <hr />
      <Dev.Button block label={() => `debug: ${v.debug}`} onClick={() => Signal.toggle(p.debug)} />
      <Dev.Button block label={() => `(reset)`} onClick={debug.reset} />
      <Dev.ObjectView name='debug' data={v} expand={0} style={{ marginTop: 20 }} />
    </div>
  );
};
