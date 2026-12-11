import React from 'react';

import { Color, D, type t } from './common.ts';
import { isCursorRootFocused, toCursorAffordance } from './m.Cursor/u/u.affordance.ts';
import { toNavigationHandler, toNavigationRootProps } from './m.Cursor/u/u.navigation.ts';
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
  const { hasLocalCurrent, cue: cursorArrival } = useCursorArrival({ items, cursor, fg: theme.fg });
  const cursorNavigation = toNavigationHandler({ items, cursor });
  const rootFocus = toCursorAffordance(
    theme,
    isCursorRootFocused(cursorRootRef.current),
    !!cursorNavigation && hasLocalCurrent,
  );
  const { className, dividers } = toRootStyle({
    theme,
    layout,
    items,
    size,
    mono,
    debug,
    style: props.style,
    navigable: !!cursorNavigation,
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
    cursorCurrentFill: rootFocus.fill.current,
    cursorArrival,
    cursorPartFill: rootFocus.fill.part,
    size,
    debug,
  };

  if (reorderModel && onReorderChange) {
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
        cursorNavigation={cursorNavigation}
        cursorRootRef={cursorRootRef}
        cursorCurrentFill={rootFocus.fill.current}
        cursorArrival={cursorArrival}
        cursorBoundary={cursorBoundary}
        cursorRootFocusHandlers={rootFocus.handlers}
        renderItem={(item, boundary) => renderItemContent(item, renderContext, boundary)}
      />
    );
  }

  const elRows = renderItems(items, renderContext, {
    path: [],
    slots: dividers?.slots,
    projection: toProjectionAnimation(props.animation, items),
  });

  return (
    <div
      ref={cursorRootRef}
      className={className}
      data-component={D.displayName}
      {...toNavigationRootProps(cursorNavigation)}
      {...rootFocus.handlers}
    >
      {cursorArrival && <CursorArrivalStyles />}
      {elRows}
    </div>
  );
};
