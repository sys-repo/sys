import type React from 'react';
import type { t } from '../common.ts';
import { toLayout } from '../u/mod.ts';
import { RowCopy } from './ui.Row.Copy.tsx';
import { RowSpaced } from './ui.Row.Spaced.tsx';
import { RowTable } from './ui.Row.Table.tsx';
import type { CursorRender } from './u.cursor.ts';

type P = t.KeyValue.ItemProps & {
  readonly cursor?: CursorRender;
};

export const Row: React.FC<P> = (props) => {
  const { item, enabled, theme, size } = props;
  if (item.kind != null && item.kind !== 'row') return null;

  const layout = toLayout(props.layout);
  const cells = layout.kind === 'table'
    ? <RowTable {...props} layout={layout} item={item} />
    : <RowSpaced {...props} layout={layout} item={item} />;

  return (
    <>
      {cells}
      {item.copy && <RowCopy copy={item.copy} enabled={enabled} theme={theme} size={size} />}
    </>
  );
};
