import React from 'react';

import { Color, D, type t } from './common.ts';
import { useCursorAffordance } from './m.Cursor/u/u.affordance.ts';
import { toCursorKeyHandler, toNavigationRootProps } from './m.Cursor/u/u.navigation.ts';
import { findItem } from './m.Cursor/u/u.resolve.ts';
import { useCursorArrival } from './m.Cursor/u/use.arrival.ts';
import { toLayout, toProjectionAnimation, toReorderModel } from './u/mod.ts';
import { toDuplicateIds } from './u/u.identity.ts';
import { toRootStyle } from './u/u.rootStyle.ts';
import {
  type RenderContext,
  renderItemContent,
  renderItems,
  toCursorBoundary,
} from './ui.item/mod.ts';
import { CursorArrivalStyles } from './ui.item/u.paint.tsx';
import { Projection } from './ui.item/ui.Projection.tsx';
import { ReorderList } from './ui/mod.ts';

export const KeyValue: React.FC<t.KeyValue.Props> = (props) => {
  const {
    cursor,
    reorder,
    debug = false,
    items = [],
    size = D.size,
    mono = D.mono,
    truncate = D.truncate,
    keySelectable,
  } = props;
  const enabled = props.enabled ?? D.enabled;
  const disabledOpacity = props.defaults?.disabledOpacity ?? D.defaults.disabledOpacity;
  const layout = toLayout(props.layout);
  const theme = Color.theme(props.theme);

  const cursorRootRef = React.useRef<HTMLDivElement | null>(null);
  const target = cursor?.enabled === false ? undefined : cursor?.model?.current;
  const current = target ? findItem(items, target) : undefined;
  const hasLocalCurrent = !!current;
  const cursorArrival = useCursorArrival({ current, mode: cursor?.arrival, fg: theme.fg });
  const rootFocus = useCursorAffordance({
    theme,
    ref: cursorRootRef,
    hasLocalCurrent,
    items,
    cursor: enabled && cursor?.entry !== false ? cursor : undefined,
  });
  const currentCopy = React.useRef<t.CopyButton.Action['activate'] | null>(null);
  const cursorKeydown = toCursorKeyHandler({
    currentCopy,
    hasLocalCurrent,
    items,
    cursor,
    enabled,
    prepareHandoff: rootFocus.prepareHandoff,
    onTab: rootFocus.onTab,
  });
  const { className, dividers } = toRootStyle({
    theme,
    layout,
    items,
    size,
    mono,
    debug,
    navigable: !!cursorKeydown,
    hasLocalCurrent,
  });

  const onReorderChange = reorder?.onChange;
  const reorderModel = reorder && reorder.enabled !== false && onReorderChange
    ? toReorderModel(items, reorder)
    : undefined;

  const renderContext: RenderContext = {
    theme: theme.name,
    fg: theme.fg,
    enabled,
    disabledOpacity,
    mono,
    truncate,
    keySelectable,
    layout,
    rootItems: items,
    cursor,
    currentCopy,
    cursorCurrentFill: rootFocus.fill,
    cursorArrival,
    size,
    debug,
  };

  if (reorderModel && onReorderChange) {
    const movableItem = enabled && cursorKeydown && current?.target.path.length === 1
      ? current.item
      : undefined;
    const rootScope: t.ObjectPath = [];
    const duplicateIds = cursor && cursor.enabled !== false ? toDuplicateIds(items) : undefined;
    const cursorBoundary = duplicateIds
      ? (item: t.KeyValue.Item) => toCursorBoundary(item, renderContext, rootScope, duplicateIds)
      : undefined;
    return (
      <ReorderList
        className={className}
        dataComponent={D.displayName}
        layout={layout}
        dividerSlots={dividers?.slots}
        fg={theme.fg}
        model={reorderModel}
        onStart={reorder.onStart}
        onChange={onReorderChange}
        onEnd={reorder.onEnd}
        cursorKeydown={cursorKeydown}
        movableItem={movableItem}
        cursorRootRef={cursorRootRef}
        cursorCurrentFill={rootFocus.fill}
        cursorArrival={cursorArrival}
        cursorBoundary={cursorBoundary}
        cursorRootFocusHandlers={rootFocus.handlers}
        renderItem={(item, boundary) =>
          renderItemContent(item, { ...renderContext, reorderItemId: item.id }, boundary)}
      />
    );
  }

  const projection = toProjectionAnimation(props.animation, items);
  const elRows = renderItems(items, renderContext, {
    path: [],
    slots: dividers?.slots,
    projection: !!projection,
  });

  return (
    <div
      ref={cursorRootRef}
      className={className}
      data-component={D.displayName}
      {...toNavigationRootProps(cursorKeydown)}
      {...rootFocus.handlers}
    >
      {cursorArrival && <CursorArrivalStyles />}
      {elRows}
      {projection && <Projection root={cursorRootRef} {...projection} />}
    </div>
  );
};
