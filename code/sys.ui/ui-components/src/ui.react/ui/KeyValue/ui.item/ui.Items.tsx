import { DataAttr, type t } from '../common.ts';
import { isGroup } from '../u/mod.ts';
import { renderLeaf } from './ui.Item.tsx';
import { itemShellProps } from './ui.ItemShell.tsx';
import type { RenderContext } from './u.context.ts';
import { type CursorBoundary, toCursorBoundary } from './u.cursor.ts';
import { keyOf, toDuplicateIds } from '../u/u.identity.ts';
import { type DividerSlot, toDividerScope, toLayoutRowGap } from './u.dividers.ts';

type SiblingScope = {
  readonly path?: t.ObjectPath;
  readonly projection?: boolean;
  readonly slots?: readonly DividerSlot[];
};

export function renderItems(
  items: readonly t.KeyValue.Item[],
  context: RenderContext,
  { path, projection, slots }: SiblingScope,
): t.ReactNode {
  const duplicateIds = toDuplicateIds(items);

  return items.map((item, index) => {
    const key = keyOf(item, index, duplicateIds);
    const cursor = toCursorBoundary(item, context, path, duplicateIds);

    const shell = itemShellProps({
      item,
      cursor,
      divider: slots?.[index],
      layout: context.layout,
      currentFill: context.cursorCurrentFill,
      arrival: context.cursorArrival,
      fg: context.fg,
    });
    const marker = projection ? { [DataAttr.projection]: 'direct-child' } : undefined;
    return (
      <div key={key} {...shell} {...marker}>
        {renderItemContent(item, context, cursor)}
      </div>
    );
  });
}

export function renderItemContent(
  item: t.KeyValue.Item,
  context: RenderContext,
  cursor?: CursorBoundary,
): t.ReactNode {
  if (!isGroup(item)) return renderLeaf(item, context, cursor?.current);
  const dividers = toDividerScope(item.items, toLayoutRowGap(context.layout));
  return renderItems(item.items, context, {
    path: cursor?.item?.target.path,
    slots: dividers?.slots,
  });
}
