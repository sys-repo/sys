import { useState } from 'react';
import { KeyValue } from '../KeyValue/mod.ts';
import type { t } from './common.ts';

type Props = Pick<t.EventsView.Props, 'mono' | 'debug' | 'theme'> & {
  readonly rows: t.KeyValue.Item.Row[];
};

/** The events row stays current across snapshots, but only while Copy is available. */
export function Summary({ rows, ...props }: Props) {
  const [model, setModel] = useState<t.KeyValue.Cursor.Model>({});
  const enabled = rows.some((row) => row.copy);
  if (!enabled && model.current) setModel({});
  const cursor: t.KeyValue.Cursor.Props | undefined = enabled
    ? { model, onChange: (e) => setModel(e.next) }
    : undefined;
  return (
    <KeyValue.UI
      items={rows}
      keySelectable={false}
      cursor={cursor}
      layout={{ kind: 'table' }}
      {...props}
    />
  );
}
