import { useState } from 'react';
import { KeyValue } from '../mod.ts';
import type { DebugSignals } from './-SPEC.Debug.tsx';
import { CursorDebug } from './-u.cursor-debug.tsx';
import { SharedCursor } from './-ui.SharedCursor.tsx';
import { RowCopy } from './-ui.RowCopy.tsx';
import { css, Is, Signal, type t } from './common.ts';

type Props = {
  debug: DebugSignals;
};

/**
 * Spec host: adapts debug signals into KeyValue's controlled props.
 */
export function Root({ debug }: Props) {
  const p = debug.props;
  if (p.sample.value === 'row-copy') return <RowCopy debug={debug} />;
  if (p.sample.value === 'cursor-alignment') return <CursorAlignment debug={debug} />;
  if (p.sample.value !== 'shared-cursor') return <SingleTable debug={debug} />;
  const v = Signal.toObject(p);
  return (
    <SharedCursor
      debug={v.debug}
      theme={v.theme}
      size={v.size}
      mono={v.mono}
      truncate={v.truncate}
      enabled={v.enabled}
      layout={debug.layout}
      reorder={v.reorder}
    />
  );
}

function CursorAlignment({ debug }: Props) {
  const v = Signal.toObject(debug.props);
  const [model, setModel] = useState<t.KeyValue.Cursor.Model>({});
  const styles = { host: css({ width: 280, minWidth: 0 }) };
  return (
    <section aria-label='Cursor alignment sample' className={styles.host.class}>
      <KeyValue.UI
        theme={v.theme}
        items={v.items}
        layout={{ kind: 'table', keyAlign: 'right', columnGap: 8 }}
        reorder={toReorderProps(debug, v.reorder)}
        animation={v.animation ? true : undefined}
        cursor={{ model, onChange: (e) => setModel(e.next) }}
      />
    </section>
  );
}

function SingleTable({ debug }: Props) {
  const p = debug.props;
  const v = Signal.toObject(p);
  const model = CursorDebug.useSnapshot(p.cursorModel);
  const keyboardEntry = KeyValue.Cursor.Keyboard.useEntry({
    enabled: v.cursor,
    items: v.items ?? [],
    cursor: {
      model,
      onChange: (e) => p.cursorModel.value = e.next,
    },
  });
  KeyValue.Cursor.Keyboard.useInsertAfter({
    enabled: v.cursor,
    ref: keyboardEntry.ref,
    items: v.items,
    cursor: { enabled: v.cursor, model },
    createItem: ({ items, siblings, index, after }) => {
      if (isHr(after) || isHr(siblings[index])) return undefined;
      return {
        id: nextHrId(items),
        kind: 'hr',
      };
    },
    onChange: (e) => p.items.value = e.next,
  });

  return (
    <div ref={keyboardEntry.ref} style={{ display: 'contents' }}>
      <KeyValue.UI
        debug={v.debug}
        theme={v.theme}
        size={v.size}
        mono={v.mono}
        truncate={v.truncate}
        keySelectable={v.keySelectable}
        enabled={v.enabled}
        layout={debug.layout}
        items={v.items}
        reorder={toReorderProps(debug, v.reorder)}
        animation={v.animation ? true : undefined}
        cursor={toCursorProps(debug, v.cursor, model, v.cursorArrival)}
      />
    </div>
  );
}

/**
 * Helpers:
 */
function isHr(item: t.KeyValue.Item | undefined): boolean {
  return item?.kind === 'hr';
}

function nextHrId(items: readonly t.KeyValue.Item[]) {
  const existing = new Set(flatIds(items));

  let index = 1;
  while (existing.has(`inserted:hr:${index}`)) index += 1;
  return `inserted:hr:${index}`;
}

function flatIds(items: readonly t.KeyValue.Item[]): string[] {
  return items.flatMap((item) => {
    const id = Is.string(item.id) && !Is.blank(item.id) ? [item.id] : [];
    return item.kind === 'group' ? [...id, ...flatIds(item.items)] : id;
  });
}

function toReorderProps(debug: DebugSignals, enabled: boolean): t.KeyValue.Reorder | undefined {
  if (!enabled) return;
  return {
    onStart: (e) => console.info('⚡️ KeyValue.reorder.onStart:', e),
    onEnd: (e) => console.info('⚡️ KeyValue.reorder.onEnd:', e),
    onChange(e) {
      console.info('⚡️ KeyValue.reorder.onChange:', e);
      debug.props.items.value = e.next;
    },
  };
}

function toCursorProps(
  debug: DebugSignals,
  enabled: boolean,
  model: t.KeyValue.Cursor.Model,
  arrival: t.KeyValue.Cursor.Arrival,
): t.KeyValue.Cursor.Props | undefined {
  if (!enabled) return;
  return {
    arrival,
    model,
    onChange: (e) => debug.props.cursorModel.value = e.next,
  };
}
