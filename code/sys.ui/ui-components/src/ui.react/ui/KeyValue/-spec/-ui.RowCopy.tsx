import { Fragment, useId, useState } from 'react';
import { KeyValue } from '../mod.ts';
import type { DebugSignals } from './-SPEC.Debug.tsx';
import { CursorDebug } from './-u.cursor-debug.tsx';
import { Buttons, Color, css, D, Signal, Str, type t, Text } from './common.ts';

const sampleUrl = 'https://example.com/sample/documents/sample-001';
const sampleReference = 'sample-reference-0123456789-abcdefghijklmnopqrstuvwxyz-0123456789';
const rows: t.KeyValue.Item.Row[] = [
  { id: 'selection-only', k: 'Selection only', v: 'Sample text', userSelect: 'text' },
  { id: 'document', k: 'Document', v: 'SAMPLE-001', href: sampleUrl },
  { id: 'reference', k: 'Reference', v: sampleReference, mono: true, userSelect: 'text' },
];

type Props = { debug: DebugSignals };
type ExampleProps = Props & DebugSignals['rowCopy']['examples'][number] & {
  write: (name: string, text: string) => Promise<void>;
};

/** Compare the same Copy actions at all three sizes. */
export function RowCopy({ debug }: Props) {
  const [result, setResult] = useState({ count: 0, message: 'No copy yet' });
  const [paste, setPaste] = useState('');
  const theme = Color.theme(debug.props.theme.value);
  const style = css({ display: 'grid', gap: 22, color: theme.fg, fontSize: 12 });
  return (
    <section aria-label='Row Copy sample' className={style.class}>
      {debug.rowCopy.examples.map((example) => (
        <Example key={example.label} debug={debug} write={write} {...example} />
      ))}
      <RowCopyFooter debug={debug} message={result.message} paste={paste} setPaste={setPaste} />
    </section>
  );

  async function write(name: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
    } catch (error) {
      setResult((prev) => ({ ...prev, message: `${name}: copy failed` }));
      throw error;
    }
    setPaste('');
    setResult((prev) => {
      const count = prev.count + 1;
      return { count, message: `${name} copied (${count})` };
    });
  }
}

function Example(props: ExampleProps) {
  const { debug, label, size, state } = props;
  const v = Signal.toObject(debug.props);
  const { showCopy, narrow, rtl } = debug.rowCopy;
  const [order, setOrder] = useState(rows);
  const copyDocument = useSampleCopy(props, 'document URL', sampleUrl);
  const copyReference = useSampleCopy(props, 'sample reference', sampleReference);
  const items = order.map(withCopy);
  const reorder: t.KeyValue.Reorder | undefined = v.reorder
    ? {
      onStart: () => state.value = { ...state.value, drags: state.value.drags + 1 },
      onChange: (e) => {
        setOrder(e.next.flatMap(({ id }) => rows.filter((row) => row.id === id)));
      },
    }
    : undefined;
  const { model } = CursorDebug.useSnapshot(state);
  const cursor: t.KeyValue.Props['cursor'] = v.cursor
    ? {
      model,
      onChange: (e) => state.value = { ...state.value, model: e.next },
    }
    : undefined;
  const baseLayout = debug.layout ?? D.layout[D.layout.default];
  const layout = { ...baseLayout, rowGap: size === 'xs' ? 0 : undefined };
  const styles = {
    example: css({ display: 'grid', gap: 8, minWidth: 0 }),
    heading: css({ margin: 0, fontSize: 12, fontWeight: 600 }),
    stage: css({ width: narrow.value ? 170 : '100%', maxWidth: '100%' }),
  };
  const heading = useId();

  return (
    <section aria-labelledby={heading} className={styles.example.class}>
      <h3 id={heading} className={styles.heading.class}>{label} ({size ?? D.size})</h3>
      <div className={styles.stage.class} dir={rtl.value ? 'rtl' : 'ltr'}>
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
}

function useSampleCopy(
  { label, write }: ExampleProps,
  item: string,
  text: string,
): t.KeyValue.Item.Copy {
  const name = `${label} · ${Str.capitalize(item)}`;
  const { activate, status } = Buttons.Copy.useAction(() => write(name, text));
  return { 'aria-label': `Copy ${item}`, onCopy: activate, status };
}

type FooterProps = Props & {
  message: string;
  paste: string;
  setPaste: (value: string) => void;
};

/** Clipboard proof belongs to the host, outside the KeyValue examples. */
function RowCopyFooter({ debug, message, paste, setPaste }: FooterProps) {
  const { examples } = debug.rowCopy;
  const cursorEnabled = debug.props.cursor.value;
  const theme = Color.theme(debug.props.theme.value);
  const inputId = useId();
  const styles = {
    base: css({
      display: 'grid',
      gap: 8,
      minWidth: 0,
      marginTop: 30,
      paddingTop: 14,
      borderTop: `6px solid ${theme.alpha(0.12).fg}`,
      userSelect: 'none',
      WebkitUserSelect: 'none',
    }),
    label: css({ fontWeight: 600 }),
    detail: css({
      display: 'grid',
      gridTemplateColumns: 'repeat(3, auto)',
      justifyContent: 'start',
      columnGap: 6,
      color: theme.alpha(theme.is.light ? 0.67 : 0.55).fg,
    }),
  };
  const summaries = examples.map(({ label, state }) => {
    const { model, drags } = state.value;
    const path = model.current?.path.join('/') ?? 'none';
    const current = cursorEnabled ? path : 'off';
    return (
      <Fragment key={label}>
        <span>{label}</span>
        <span>· current: {current}</span>
        <span>· drags: {drags}</span>
      </Fragment>
    );
  });

  return (
    <footer aria-label='Clipboard verification' style={styles.base.style}>
      <label htmlFor={inputId} className={styles.label.class}>Verification</label>
      <Text.Input.UI
        value={paste}
        onChange={(e) => setPaste(e.value)}
        onReady={({ input }) => input.id = inputId}
        theme={theme.name}
        border={{ mode: 'outline' }}
        borderRadius={4}
        placeholder='Paste the copied text here'
      />
      <div>{message}</div>
      <div className={styles.detail.class}>{summaries}</div>
    </footer>
  );
}
