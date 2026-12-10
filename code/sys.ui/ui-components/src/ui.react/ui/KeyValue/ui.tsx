import React from 'react';

import { Color, D, type t } from './common.ts';
import { isCursorRootFocused, toCursorAffordance } from './m.Cursor/u/u.affordance.ts';
import { toNavigationHandler, toNavigationRootProps } from './m.Cursor/u/u.navigation.ts';
import { useCursorArrival } from './m.Cursor/u/use.arrival.ts';
import { toLayout, toProjectionAnimation, toReorderModel } from './u/mod.ts';
import { toDuplicateIds } from './u/u.identity.ts';
import { toRootClass } from './u/u.rootStyle.ts';
import {
  type RenderContext,
  renderItems,
  renderRootItem,
  toCursorBoundary,
} from './ui.item/mod.ts';
import { CursorArrivalStyles } from './ui.item/u.cursorPaint.tsx';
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
  const className = toRootClass({
    theme,
    layout,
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

  /** Motion Reorder owns item motion while active; projection is the static path only. */
  const projection = reorderModel ? undefined : toProjectionAnimation(props.animation, items);
  const renderContext: RenderContext = {
    theme: theme.name,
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
    projection,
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
        renderItem={(item, boundary) => renderRootItem(item, renderContext, boundary)}
      />
    );
  }

  const elRows = renderItems(items, renderContext, []);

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
