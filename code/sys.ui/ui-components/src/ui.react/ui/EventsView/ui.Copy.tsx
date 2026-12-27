import { createRef, useCallback, useMemo, useState } from 'react';
import { KeyValue } from '../KeyValue/mod.ts';
import type { t } from './common.ts';
import { CopyOwner } from './ui.Copy.Owner.tsx';

type Row = t.KeyValue.Item.Row;
type Status = t.CopyButton.Status;
type Props = Pick<t.KeyValue.Props, 'cursor' | 'layout' | 'mono' | 'debug' | 'theme'> & {
  readonly rows: Row[];
  /** Only the summary action can retire while its row survives. */
  readonly copyRevision?: number;
};

const idle: Status = { kind: 'idle' };

/** Key the actions, never the table. Cursor moves reuse the bound rows and their owners. */
export function CopyTable({ rows, copyRevision = 0, ...props }: Props) {
  const [feedback, setFeedback] = useState<ReadonlyMap<string, Status>>(() => new Map());
  const report = useCallback((id: string, status?: Status) => {
    setFeedback((prev) => {
      const next = new Map(prev);
      if (status) next.set(id, status);
      else next.delete(id);
      return next;
    });
  }, []);

  const { owners, items } = useMemo(() => {
    const owners: t.ReactNode[] = [];
    if (!rows.some((row) => row.copy)) return { owners, items: rows };

    // A pointer action must also be reachable from the keyboard cursor.
    const eligible = new Set(KeyValue.Cursor.scope(rows).items.map(({ id }) => id));
    const items = rows.map((row): Row => {
      if (!row.copy) return row;
      if (!row.id || !eligible.has(row.id)) return { ...row, copy: undefined };
      const id = `${copyRevision}:${row.id}`;
      const action = createRef<t.CopyButton.OnCopy>();
      const write = row.copy.onCopy;
      owners.push(<CopyOwner key={id} {...{ id, write, action, report }} />);
      const onCopy = () => action.current?.() ?? Promise.resolve();
      const status = feedback.get(id) ?? idle;
      return { ...row, copy: { ...row.copy, onCopy, status } };
    });
    return { owners, items };
  }, [rows, copyRevision, feedback, report]);

  return (
    <>
      {owners}
      <KeyValue.UI items={items} keySelectable={false} {...props} />
    </>
  );
}
