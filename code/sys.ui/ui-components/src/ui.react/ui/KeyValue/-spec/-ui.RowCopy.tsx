import { useId, useState } from 'react';
import { KeyValue } from '../mod.ts';
import type { DebugSignals } from './-SPEC.Debug.tsx';
import { Buttons, Color, css, D, Signal, type t, Text } from './common.ts';

const sampleUrl = 'https://example.com/sample/documents/sample-001';
const sampleReference = 'sample-reference-0123456789-abcdefghijklmnopqrstuvwxyz-0123456789';
const rows: t.KeyValue.Item.Row[] = [
  { id: 'state', k: 'State', v: 'Published' },
  { id: 'document', k: 'Document', v: 'SAMPLE-001', href: sampleUrl },
  { id: 'reference', k: 'Reference', v: sampleReference, mono: true, userSelect: 'text' },
];
const densities = ['Default', 'Compact'] as const;
type Density = (typeof densities)[number];
type Props = { debug: DebugSignals };

/** Compare the same Copy actions at the default and tightest row densities. */
export function RowCopy({ debug }: Props) {
  const theme = Color.theme(debug.props.theme.value);
  const style = css({ display: 'grid', gap: 22, color: theme.fg, fontSize: 12 });
  return (
    <section aria-label='Row Copy sample' className={style.class}>
      {densities.map((density) => <Example key={density} density={density} debug={debug} />)}
      <RowCopyFooter debug={debug} />
    </section>
  );
}

function Example({ debug, density }: Props & { density: Density }) {
  const v = Signal.toObject(debug.props);
  const { showCopy, narrow, rtl, result, examples } = debug.rowCopy;
  const state = examples[density];
  const [order, setOrder] = useState(rows);
  const { activate, status } = Buttons.Copy.useAction(() =>
    writeClipboard(sampleUrl, 'Document URL')
  );
  const copyDocument = { 'aria-label': 'Copy document URL', onCopy: activate, status };
  const copyReference = {
    'aria-label': 'Copy sample reference',
    onCopy: () => writeClipboard(sampleReference, 'Sample reference').catch(() => undefined),
  };
  const items = order.map(withCopy);
  const reorder: t.KeyValue.Reorder | undefined = v.reorder
    ? {
      onStart: () => state.value = { ...state.value, drags: state.value.drags + 1 },
      onChange: (e) => {
        setOrder(e.next.flatMap(({ id }) => rows.filter((row) => row.id === id)));
      },
    }
    : undefined;
  const cursor: t.KeyValue.Props['cursor'] = v.cursor
    ? {
      model: state.value.model,
      onChange: (e) => state.value = { ...state.value, model: e.next },
    }
    : undefined;
  const compact = density === 'Compact';
  const size = compact ? 'xs' : undefined;
  const baseLayout = debug.layout ?? D.layout[D.layout.default];
  const layout = { ...baseLayout, rowGap: compact ? 0 : undefined };
  const styles = {
    example: css({ display: 'grid', gap: 8, minWidth: 0 }),
    heading: css({ margin: 0, fontSize: 12, fontWeight: 600 }),
    stage: css({ width: narrow.value ? 170 : '100%', maxWidth: '100%' }),
  };
  const heading = useId();

  return (
    <section aria-labelledby={heading} className={styles.example.class}>
      <h3 id={heading} className={styles.heading.class}>{density} ({size ?? D.size})</h3>
      <div
        data-row-copy-stage={density}
        className={styles.stage.class}
        dir={rtl.value ? 'rtl' : 'ltr'}
      >
        <KeyValue.UI
          theme={v.theme}
          size={size}
          enabled={v.enabled}
          mono={v.mono}
          truncate={v.truncate}
          layout={layout}
          items={items}
          reorder={reorder}
          cursor={cursor}
        />
      </div>
    </section>
  );

  function withCopy(item: t.KeyValue.Item.Row): t.KeyValue.Item.Row {
    if (!showCopy.value) return item;
    if (item.id === 'document') return { ...item, copy: copyDocument };
    if (item.id === 'reference') return { ...item, copy: copyReference };
    return item;
  }

  async function writeClipboard(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      result.value = `${density} · ${label} copied`;
    } catch (error) {
      result.value = `${density} · ${label}: copy failed`;
      throw error;
    }
  }
}

/** Clipboard proof belongs to the host, outside both KeyValue examples. */
function RowCopyFooter({ debug }: Props) {
  const { result, examples } = debug.rowCopy;
  const cursorEnabled = debug.props.cursor.value;
  const theme = Color.theme(debug.props.theme.value);
  const [paste, setPaste] = useState('');
  const inputId = useId();
  const styles = {
    base: css({
      display: 'grid',
      gap: 8,
      minWidth: 0,
      paddingTop: 14,
      borderTop: `6px solid ${theme.alpha(0.12).fg}`,
      color: theme.fg,
      fontSize: 12,
    }),
    label: css({ fontWeight: 600 }),
    detail: css({ color: theme.alpha(0.65).fg, fontSize: 11 }),
  };
  const summaries = densities.map((density) => {
    const { model, drags } = examples[density].value;
    const path = model.current?.path.join('/') ?? 'none';
    const current = cursorEnabled ? path : 'off';
    return <div key={density}>{density} · Current: {current} · Drags: {drags}</div>;
  });

  return (
    <footer aria-label='Clipboard verification' className={styles.base.class}>
      <label htmlFor={inputId} className={styles.label.class}>Paste to verify</label>
      <Text.Input.UI
        value={paste}
        onChange={(e) => setPaste(e.value)}
        onReady={({ input }) => input.id = inputId}
        theme={theme.name}
        border={{ mode: 'outline' }}
        placeholder='Paste the copied text here'
      />
      <div>{result.value}</div>
      <div className={styles.detail.class}>{summaries}</div>
    </footer>
  );
}
