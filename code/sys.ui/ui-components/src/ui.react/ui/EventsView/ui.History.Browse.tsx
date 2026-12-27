import { useState } from 'react';
import { KeyValue } from '../KeyValue/mod.ts';
import type { t } from './common.ts';
import { CopyTable } from './ui.Copy.tsx';

type Props = Pick<t.EventsView.Props, 'mono' | 'debug' | 'theme'> & {
  readonly rows: t.KeyValue.Item.Row[];
};

/** Cursor changes rerender the table without re-projecting the supplied events. */
export function Browse({ rows, mono, debug, theme }: Props) {
  const [current, setCurrent] = useState<t.KeyValue.Cursor.Target>();
  const model = KeyValue.Cursor.set({}, rows, current);
  if (current && !model.current) setCurrent(undefined);

  return (
    <CopyTable
      rows={rows}
      layout={{ kind: 'table', keyAlign: 'right', columnGap: 8 }}
      cursor={{ model, onChange: (e) => setCurrent(e.next.current) }}
      {...{ mono, debug, theme }}
    />
  );
}
