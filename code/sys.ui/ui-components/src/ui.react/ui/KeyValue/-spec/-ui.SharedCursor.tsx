import { useState } from 'react';
import { Color, css, type t } from './common.ts';
import { Button } from '../../Button/mod.ts';
import { KeyValue } from '../mod.ts';

type Props =
  & Pick<t.KeyValue.Props, 'theme' | 'layout' | 'size' | 'mono' | 'truncate' | 'enabled' | 'debug'>
  & { reorder: boolean };

type Readout = { model: t.KeyValue.Cursor.Model; changes: number; saves: number };
const initial: Readout = {
  model: { current: KeyValue.Cursor.target(['status']) },
  changes: 0,
  saves: 0,
};
const tableB: t.KeyValue.Item[] = [{ id: 'status', k: 'status', v: 'Ready' }];

/** Two independent tab stops that share one host-owned selection, without any arrival flash. */
export function SharedCursor({ reorder, ...props }: Props) {
  const [readout, setReadout] = useState(initial);
  const onSave = () => setReadout((prev) => ({ ...prev, saves: prev.saves + 1 }));
  const [itemsA, setItemsA] = useState(() => tableA(onSave));
  const [itemsB, setItemsB] = useState(tableB);
  const cursor: t.KeyValue.Cursor.Props = {
    model: readout.model,
    arrival: false,
    onChange: ({ next }) =>
      setReadout((prev) => ({ ...prev, model: next, changes: prev.changes + 1 })),
  };
  const theme = Color.theme(props.theme);
  const styles = {
    base: css({ display: 'grid', gap: 18, color: theme.fg, fontSize: 13, lineHeight: 1.45 }),
    table: css({ display: 'grid', gap: 8 }),
    host: css({ display: 'grid', justifyItems: 'start', gap: 4 }),
    counts: css({ fontSize: 12, color: Color.alpha(theme.fg, 0.7) }),
  };
  return (
    <div className={styles.base.class}>
      <div className={styles.host.class}>
        <Button theme={theme.name} tone='accent' onClick={() => setReadout(initial)}>
          Reset cursor to B: status
        </Button>
        <small className={styles.counts.class}>
          Cursor requests: {readout.changes} · Save presses: {readout.saves}
        </small>
      </div>
      <section className={styles.table.class} aria-label='Table A'>
        <strong>Table A</strong>
        <KeyValue.UI {...props} items={itemsA} cursor={cursor} reorder={toReorder(setItemsA)} />
      </section>
      <section className={styles.table.class} aria-label='Table B'>
        <strong>Table B</strong>
        <KeyValue.UI {...props} items={itemsB} cursor={cursor} reorder={toReorder(setItemsB)} />
      </section>
    </div>
  );

  function toReorder(setItems: (items: t.KeyValue.Item[]) => void): t.KeyValue.Reorder | undefined {
    return reorder ? { onChange: ({ next }) => setItems(next) } : undefined;
  }
}

function tableA(onSave: () => void): t.KeyValue.Item[] {
  return [
    { id: 'name', k: 'name', v: 'Ada' },
    { id: 'action', k: 'action', v: <KeyValue.ActionButton label='Save' onClick={onSave} /> },
  ];
}
