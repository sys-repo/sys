import React from 'react';
import { Reorder as ReorderBase, type t } from '../common.ts';
import type { CursorArrivalCue } from '../m.Cursor/u/use.arrival.ts';
import { toNavigationRootProps } from '../m.Cursor/u/u.navigation.ts';
import type { Boundary as CursorBoundary } from '../m.Cursor/u/u.render.ts';
import { type ReorderModel, sameIds, toReorderChange, toReorderedItems } from '../u/mod.ts';
import { CursorArrivalStyles } from '../ui.item/u.paint.tsx';
import { itemShellProps } from '../ui.item/ui.ItemShell.tsx';
import type { DividerSlot } from '../ui.item/u.dividers.ts';
import { ReorderItem, type ReorderPress } from './ui.Reorder.Item.tsx';
import { moveCurrentItem } from './u.keyboardReorder.ts';

type ItemId = string;
type ItemIds = readonly ItemId[];
type CursorRootFocusHandlers = Pick<
  React.HTMLAttributes<HTMLElement>,
  'onFocusCapture' | 'onBlurCapture' | 'onKeyDownCapture'
>;

type P = {
  dataComponent: string;
  layout: t.KeyValue.Layout;
  dividerSlots?: readonly DividerSlot[];
  fg: t.Color.Theme['fg'];
  model: ReorderModel;
  className: t.Style.Classname;
  onStart?: t.KeyValue.Reorder.StartHandler;
  onChange: t.KeyValue.Reorder.ChangeHandler;
  onEnd?: t.KeyValue.Reorder.EndHandler;
  cursorKeydown?: React.KeyboardEventHandler<HTMLElement>;
  moveTarget?: t.KeyValue.Cursor.Target;
  cursorRootRef?: React.Ref<HTMLDivElement>;
  cursorCurrentFill: t.Color.Rgba;
  cursorArrival?: CursorArrivalCue;
  cursorBoundary?: (item: t.KeyValue.Item) => CursorBoundary | undefined;
  cursorRootFocusHandlers?: CursorRootFocusHandlers;
  renderItem: (item: t.KeyValue.Item, cursor?: CursorBoundary) => t.ReactNode;
};

/**
 * Internal Motion-backed KeyValue reorder list.
 */
export const ReorderList: React.FC<P> = (props) => {
  const { dataComponent, layout, model, onChange, onEnd, onStart, renderItem } = props;
  const press = React.useRef<ReorderPress | undefined>(undefined);
  const startIdsRef = React.useRef<ItemIds | undefined>(undefined);
  const currentIdsRef = React.useRef<ItemIds | undefined>(undefined);

  const itemRef = (id: ItemId, ids: ItemIds): t.KeyValue.Reorder.ItemRef | undefined => {
    const index = ids.indexOf(id);
    const item = model.byId.get(id);
    if (!item || index < 0) return;
    return { id, item, index };
  };

  const onDragStart = (id: ItemId) => {
    startIdsRef.current = [...model.ids];
    currentIdsRef.current = [...model.ids];
    const active = itemRef(id, model.ids);
    if (active) onStart?.({ active, items: [...model.items] });
  };

  const onDragEnd = (id: ItemId) => {
    const currentIds = currentIdsRef.current ?? model.ids;
    const active = itemRef(id, currentIds);
    const startIds = startIdsRef.current;
    const changed = startIds ? !sameIds(startIds, currentIds) : false;
    const items = toReorderedItems(currentIds, model.byId) ?? [...model.items];

    startIdsRef.current = undefined;
    currentIdsRef.current = undefined;
    if (active) onEnd?.({ active, items, changed });
  };

  const onReorder = (nextIds: ItemId[]) => {
    const previousIds = currentIdsRef.current ?? model.ids;
    const change = toReorderChange({ nextIds, previousIds, byId: model.byId });
    if (!change) return;

    currentIdsRef.current = change.ids;
    if (!change.changed) return;

    onChange({ next: change.next });
  };

  const { cursorKeydown, moveTarget } = props;
  const onKeyDown: React.KeyboardEventHandler<HTMLElement> = (event) => {
    const target = press.current ? undefined : moveTarget;
    if (target && moveCurrentItem(event, model, target, onChange)) return;
    cursorKeydown?.(event);
  };
  const navigationProps = toNavigationRootProps(cursorKeydown && onKeyDown);

  const elItems = model.ids.map((id, index) => {
    const item = model.byId.get(id);
    if (!item) return null;
    const cursor = props.cursorBoundary?.(item);
    const shell = itemShellProps({
      item,
      layout,
      cursor,
      divider: props.dividerSlots?.[index],
      currentFill: props.cursorCurrentFill,
      arrival: props.cursorArrival,
      fg: props.fg,
    });
    return (
      <ReorderItem
        as='div'
        key={id}
        value={id}
        press={press}
        {...shell}
        onDragStart={() => onDragStart(id)}
        onDragEnd={() => onDragEnd(id)}
      >
        {renderItem(item, cursor)}
      </ReorderItem>
    );
  });

  return (
    <ReorderBase.Group
      as='div'
      axis='y'
      values={model.ids}
      onReorder={onReorder}
      ref={props.cursorRootRef}
      className={props.className}
      data-component={dataComponent}
      {...navigationProps}
      {...props.cursorRootFocusHandlers}
    >
      {props.cursorArrival && <CursorArrivalStyles />}
      {elItems}
    </ReorderBase.Group>
  );
};
