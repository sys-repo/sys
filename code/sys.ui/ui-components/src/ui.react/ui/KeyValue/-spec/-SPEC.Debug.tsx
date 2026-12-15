import { KeyValue } from '../mod.ts';
import { Color, css, D, Dev, LocalStorage, Obj, Signal, Spec, type t } from './common.ts';
import { SAMPLE, type SampleKind } from './-u.sample.items.tsx';
import { CursorDebug } from './mod.ts';
import { SampleControls } from './-ui.Sample.Controls.tsx';
import { ProjectionMotion } from './-ui.ProjectionMotion.tsx';
import { SamplePicker } from './-ui.Sample.Picker.tsx';

type P = t.KeyValue.Props;
type DebugStorage = Pick<P, 'theme' | 'debug' | 'size' | 'mono' | 'truncate' | 'enabled'> & {
  reorder: boolean;
  animation: boolean;
  cursor: boolean;
  cursorArrival: t.KeyValue.Cursor.Arrival;
  layout: t.KeyValue.Layout['kind'];
  layoutSpaced: t.KeyValue.Layout.Spaced;
  layoutTable: t.KeyValue.Layout.Table;
  sample?: SampleKind;
};

const STORAGE_KEY = `dev:${D.displayName}`;
const noCopyResult = 'No copy yet';
const DEFAULTS: DebugStorage = {
  theme: 'Dark',
  debug: false,
  size: D.size,
  mono: D.mono,
  truncate: D.truncate,
  enabled: true,
  reorder: true,
  animation: true,
  cursor: true,
  cursorArrival: 'flash',
  layout: D.layout.default,
  layoutSpaced: D.layout.spaced,
  layoutTable: D.layout.table,
  sample: 'comprehensive',
};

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

  const store = LocalStorage.immutable<DebugStorage>(STORAGE_KEY, DEFAULTS);
  const snap = store.current;

  const props = {
    debug: s(snap.debug),
    theme: s(snap.theme),
    size: s(snap.size),
    mono: s(snap.mono),
    truncate: s(snap.truncate),
    keySelectable: s<P['keySelectable']>(undefined),
    enabled: s(snap.enabled ?? true),
    reorder: s(snap.reorder ?? false),
    animation: s(snap.animation ?? false),
    cursor: s(snap.cursor ?? false),
    cursorArrival: s(CursorDebug.toArrival(snap.cursorArrival ?? DEFAULTS.cursorArrival)),
    cursorModel: s<t.KeyValue.Cursor.Model>({}),
    layout: s(snap.layout),
    layoutSpaced: {
      kind: 'spaced',
      columnGap: s((snap.layoutSpaced ?? {}).columnGap),
      rowGap: s((snap.layoutSpaced ?? {}).rowGap),
      align: s((snap.layoutSpaced ?? {}).align),
    },
    layoutTable: {
      kind: 'table',
      keyMax: s((snap.layoutTable ?? {}).keyMax),
      columnGap: s((snap.layoutTable ?? {}).columnGap),
      rowGap: s((snap.layoutTable ?? {}).rowGap),
      align: s((snap.layoutTable ?? {}).align),
      keyAlign: s((snap.layoutTable ?? {}).keyAlign),
    },
    items: s<t.KeyValue.Item[]>(),
    sample: s(snap.sample),
  };
  const p = props;
  const { attach } = Spec.attachments({
    shared() {
      store.change((d) => {
        d.theme = p.theme.value;
        d.debug = p.debug.value;
        d.size = p.size.value;
        d.mono = p.mono.value;
        d.truncate = p.truncate.value;
        d.enabled = p.enabled.value;
        d.reorder = p.reorder.value;
        d.animation = p.animation.value;
        d.cursor = p.cursor.value;
        d.cursorArrival = p.cursorArrival.value;
        d.sample = p.sample.value;

        d.layout = p.layout.value;

        d.layoutSpaced = d.layoutSpaced ?? {};
        d.layoutSpaced.columnGap = p.layoutSpaced.columnGap.value;
        d.layoutSpaced.rowGap = p.layoutSpaced.rowGap.value;
        d.layoutSpaced.align = p.layoutSpaced.align.value;

        d.layoutTable = d.layoutTable ?? {};
        d.layoutTable.keyMax = p.layoutTable.keyMax.value;
        d.layoutTable.columnGap = p.layoutTable.columnGap.value;
        d.layoutTable.rowGap = p.layoutTable.rowGap.value;
        d.layoutTable.align = p.layoutTable.align.value;
        d.layoutTable.keyAlign = p.layoutTable.keyAlign.value;
      });
    },
  });

  const rowCopyDefaults = (): { model: t.KeyValue.Cursor.Model; drags: number } => ({
    model: { current: KeyValue.Cursor.target(['state']) },
    drags: 0,
  });
  const rowCopy = {
    showCopy: s(true),
    narrow: s(false),
    rtl: s(false),
    result: s(noCopyResult),
    examples: { Default: s(rowCopyDefaults()), Compact: s(rowCopyDefaults()) },
  };
  function listen() {
    Signal.listen({ props, rowCopy }, true);
  }
  function reset() {
    rowCopy.showCopy.value = true;
    rowCopy.narrow.value = false;
    rowCopy.rtl.value = false;
    rowCopy.result.value = noCopyResult;
    rowCopy.examples.Default.value = rowCopyDefaults();
    rowCopy.examples.Compact.value = rowCopyDefaults();
    Signal.walk(p, (e) => e.mutate(Obj.Path.get(DEFAULTS, e.path)));
    p.cursorModel.value = {};
    p.items.value = SAMPLE.items(DEFAULTS.sample);
  }

  p.items.value = SAMPLE.items(p.sample.value);
  return {
    props,
    rowCopy,
    listen,
    reset,
    attach,
    get layout(): t.KeyValue.Layout | undefined {
      const v = p.layout.value;
      if (v === 'spaced') return Signal.toObject(p.layoutSpaced) as t.KeyValue.Layout.Spaced;
      if (v === 'table') return Signal.toObject(p.layoutTable) as t.KeyValue.Layout.Table;
      return;
    },
  };
}

/** Compose the controls and samples for the KeyValue specimen. */
export function Debug({ debug, style }: DebugProps) {
  Signal.useRedrawEffect(debug.listen);
  const p = debug.props;
  const sample = p.sample.value;
  const showDebugToggle = sample !== 'cursor-alignment' && sample !== 'row-copy';
  const showProjection = showDebugToggle && sample !== 'shared-cursor';
  const theme = Color.theme();
  const styles = {
    base: css({ color: theme.fg }),
    title: css({ fontWeight: 'bold', marginBottom: 4 }),
  };

  return (
    <div className={css(styles.base, style).class}>
      <div className={styles.title.class}>{D.name}</div>
      <Dev.Button
        block
        label={() => `theme: ${p.theme.value ?? '<undefined>'}`}
        onClick={() => Signal.cycle<t.CommonTheme>(p.theme, ['Light', 'Dark'])}
      />
      <SampleControls debug={debug} theme={theme.name} />
      <hr style={{ marginTop: 15 }} />
      <SamplePicker debug={debug} theme={theme.name} />
      {showProjection && <ProjectionMotion debug={debug} theme={theme.name} />}
      <hr style={{ marginTop: 25 }} />
      {showDebugToggle && (
        <Dev.Button
          block
          label={() => `debug: ${p.debug.value}`}
          onClick={() => Signal.toggle(p.debug)}
        />
      )}
      <Dev.Button block label='(reset)' onClick={debug.reset} />
      <Dev.ObjectView name='debug' data={Signal.toObject(p)} expand={0} style={{ marginTop: 20 }} />
    </div>
  );
}
