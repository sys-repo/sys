import { useState } from 'react';
import { KeyValue } from '../KeyValue/mod.ts';
import type { t } from './common.ts';

type Snapshot = readonly t.EventWithKind[];
type Selection = {
  readonly current: t.KeyValue.Cursor.Target;
  readonly snapshot?: Snapshot;
};
type Props = Pick<t.EventsView.Props, 'mono' | 'debug' | 'theme'> & {
  readonly rows: t.KeyValue.Item.Row[];
  readonly snapshot?: Snapshot;
};

/** Cursor changes rerender the table without re-projecting the supplied events. */
export function Browse({ rows, snapshot, mono, debug, theme }: Props) {
  const [selection, setSelection] = useState<Selection>();
  const current = selection?.snapshot === snapshot ? selection?.current : undefined;
  const valid = current &&
    KeyValue.Cursor.scope(rows).items.some(({ id }) => id === current.path[0]);
  if (selection && !valid) setSelection(undefined);

  return (
    <KeyValue.UI
      items={rows}
      layout={{ kind: 'table', keyAlign: 'right', columnGap: 8 }}
      keySelectable={false}
      cursor={{
        model: { current: valid ? current : undefined },
        onChange(e) {
          const current = e.next.current;
          setSelection(current ? { current, snapshot } : undefined);
        },
      }}
      {...{ mono, debug, theme }}
    />
  );
}
