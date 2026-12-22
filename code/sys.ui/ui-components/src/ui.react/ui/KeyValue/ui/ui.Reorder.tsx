import React from 'react';
import { Reorder as ReorderBase, type t } from '../common.ts';
import type { CursorArrivalCue } from '../m.Cursor/u/use.arrival.ts';
import { toNavigationRootProps } from '../m.Cursor/u/u.navigation.ts';
import type { Boundary as CursorBoundary } from '../m.Cursor/u/u.render.ts';
import { type ReorderModel, sameIds, toReorderChange, toReorderedItems } from '../u/mod.ts';
import { CursorArrivalStyles } from '../ui.item/u.paint.tsx';
import { itemShellProps } from '../ui.item/ui.ItemShell.tsx';
import type { DividerSlot } from '../ui.item/u.dividers.ts';
import { ReorderItem } from './ui.Reorder.Item.tsx';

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
  cursorRootRef?: React.Ref<HTMLDivElement>;
  cursorCurrentFill: t.Color.Rgba;
  cursorArrival?: CursorArrivalCue;
  cursorBoundary?: (item: t.KeyValue.Item) => CursorBoundary | undefined;
  cursorRootFocusHandlers?: Pick<
    React.HTMLAttributes<HTMLElement>,
    'onFocusCapture' | 'onBlurCapture' | 'onKeyDownCapture'
  >;
  renderItem: (item: t.KeyValue.Item, cursor?: CursorBoundary) => t.ReactNode;
};

type ItemId = string;
type ItemIds = readonly ItemId[];
type DragHandler = (id: ItemId) => void;
type MotionReorderHandler = (nextIds: ItemId[]) => void;

/**
 * Internal Motion-backed KeyValue reorder list.
 */
export const ReorderList: React.FC<P> = (props) => {
  const { dataComponent, layout, model, onChange, onEnd, onStart, renderItem } = props;
  const startIdsRef = React.useRef<ItemIds | undefined>(undefined);
  const currentIdsRef = React.useRef<ItemIds | undefined>(undefined);

  const itemRef = (id: ItemId, ids: ItemIds): t.KeyValue.Reorder.ItemRef | undefined => {
    const index = ids.indexOf(id);
    const item = model.byId.get(id);
    if (!item || index < 0) return;
    return { id, item, index };
  };

  const onDragStart: DragHandler = (id) => {
    startIdsRef.current = [...model.ids];
    currentIdsRef.current = [...model.ids];
    const active = itemRef(id, model.ids);
    if (active) onStart?.({ active, items: [...model.items] });
  };

  const onDragEnd: DragHandler = (id) => {
    const currentIds = currentIdsRef.current ?? model.ids;
    const active = itemRef(id, currentIds);
    const startIds = startIdsRef.current;
    const changed = startIds ? !sameIds(startIds, currentIds) : false;
    const items = toReorderedItems(currentIds, model.byId) ?? [...model.items];

    startIdsRef.current = undefined;
    currentIdsRef.current = undefined;
    if (active) onEnd?.({ active, items, changed });
  };

  const onReorder: MotionReorderHandler = (nextIds) => {
    const previousIds = currentIdsRef.current ?? model.ids;
    const change = toReorderChange({ nextIds, previousIds, byId: model.byId });
    if (!change) return;

    currentIdsRef.current = change.ids;
    if (!change.changed) return;

    onChange({ next: change.next });
  };

  const elItems = model.ids.map((id, index) => {
    const item = model.byId.get(id);
    if (!item) return null;
    const cursor = props.cursorBoundary?.(item);
    const divider = props.dividerSlots?.[index];
    return (
      <ReorderItem
        as='div'
        key={id}
        value={id}
        {...itemShellProps({
          item,
          layout,
          divider,
          cursor,
          currentFill: props.cursorCurrentFill,
          arrival: props.cursorArrival,
          fg: props.fg,
        })}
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
      {...toNavigationRootProps(props.cursorKeydown)}
      {...props.cursorRootFocusHandlers}
    >
      {props.cursorArrival && <CursorArrivalStyles />}
      {elItems}
    </ReorderBase.Group>
  );
};
