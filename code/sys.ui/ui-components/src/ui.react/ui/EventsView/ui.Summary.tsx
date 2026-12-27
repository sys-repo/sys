import { useState } from 'react';
import type { t } from './common.ts';
import { CopyTable } from './ui.Copy.tsx';

type Props = Pick<t.EventsView.Props, 'mono' | 'debug' | 'theme'> & {
  readonly rows: t.KeyValue.Item.Row[];
  readonly copyRevision?: number;
};

/** The events row stays current across snapshots, but only while Copy is available. */
export function Summary(props: Props) {
  const [model, setModel] = useState<t.KeyValue.Cursor.Model>({});
  const enabled = props.copyRevision !== undefined;
  if (!enabled && model.current) setModel({});
  const cursor: t.KeyValue.Cursor.Props | undefined = enabled
    ? { model, onChange: (e) => setModel(e.next) }
    : undefined;
  return <CopyTable {...props} cursor={cursor} layout={{ kind: 'table' }} />;
}
