import type React from 'react';
import type { t } from '../common.ts';
import type { CurrentCopy } from '../m.Cursor/u/u.copy.ts';
import { toLayout } from '../u/mod.ts';
import { RowCopy } from './ui.Row.Copy.tsx';
import { RowSpaced } from './ui.Row.Spaced.tsx';
import { RowTable } from './ui.Row.Table.tsx';

type Props = t.KeyValue.ItemProps & { currentCopy?: CurrentCopy; reorderItemId?: string };

export const Row: React.FC<Props> = ({ currentCopy, reorderItemId, ...props }) => {
  const { item, enabled, theme, size } = props;
  if (item.kind != null && item.kind !== 'row') return null;

  const { copy } = item;
  const layout = toLayout(props.layout);
  const cells = layout.kind === 'table'
    ? <RowTable {...props} layout={layout} item={item} />
    : <RowSpaced {...props} layout={layout} item={item} />;

  // Retire a held press, not the editor beside it, when a drag shell changes subjects.
  const key = reorderItemId === undefined
    ? copy?.revision
    : `${copy?.revision ?? ''}:${reorderItemId}`;
  return (
    <>
      {cells}
      {copy && <RowCopy key={key} {...{ copy, currentCopy, enabled, theme, size }} />}
    </>
  );
};
