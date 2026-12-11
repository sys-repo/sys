import React from 'react';
import { type t } from '../common.ts';
import { isGroup, type ProjectionAnimationModel } from '../u/mod.ts';
import { renderLeaf } from './ui.Item.tsx';
import { ItemFrame } from './ui.ItemFrame.tsx';
import { type RenderContext } from './u.context.ts';
import { type CursorBoundary, toCursorBoundary } from './u.cursor.ts';
import { keyOf, toDuplicateIds } from '../u/u.identity.ts';
import { type DividerSlot, toDividerScope, toLayoutRowGap } from './u.dividers.ts';

type SiblingScope = {
  readonly path?: t.ObjectPath;
  readonly projection?: ProjectionAnimationModel;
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

    return (
      <ItemFrame
        key={key}
        item={item}
        context={context}
        cursor={cursor}
        projection={projection}
        divider={slots?.[index]}
      >
        {renderItemContent(item, context, cursor)}
      </ItemFrame>
    );
  });
}

export function renderItemContent(
  item: t.KeyValue.Item,
  context: RenderContext,
  cursor?: CursorBoundary,
): t.ReactNode {
  if (!isGroup(item)) return renderLeaf(item, context, cursor);
  const dividers = toDividerScope(item.items, toLayoutRowGap(context.layout));
  return renderItems(item.items, context, {
    path: cursor?.item?.target.path,
    slots: dividers?.slots,
  });
}
