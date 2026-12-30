import React from 'react';
import { Reorder as ReorderBase, type t } from '../common.ts';
import type { CursorArrivalCue } from '../m.Cursor/u/use.arrival.ts';
import { toRowGestureTarget } from '../m.Cursor/u/u.dom.ts';
import { toNavigationRootProps } from '../m.Cursor/u/u.navigation.ts';
import type { Boundary as CursorBoundary } from '../m.Cursor/u/u.render.ts';
import { type ReorderModel, sameIds, toReorderChange, toReorderedItems } from '../u/mod.ts';
import { CursorArrivalStyles } from '../ui.item/u.paint.tsx';
import { itemShellProps } from '../ui.item/ui.ItemShell.tsx';
import type { DividerSlot } from '../ui.item/u.dividers.ts';
import { ReorderItem, type ReorderPress } from './ui.Reorder.Item.tsx';
import { useKeyboardReorder } from './u.keyboardReorder.ts';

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
  movableItem?: t.KeyValue.Item;
  cursorRootRef: React.RefObject<HTMLDivElement | null>;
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
  const startIdsRef = React.useRef<ItemIds | undefined>(undefined);
  const currentIdsRef = React.useRef<ItemIds | undefined>(undefined);
  const dragPointerId = React.useRef<number | undefined>(undefined);
  const { cursorKeydown, cursorRootRef, movableItem } = props;
  const keyboard = useKeyboardReorder(model, movableItem, onChange);
  const { roots, press, onPress, pointerBusy } = useReorderPress(cursorRootRef, keyboard.release);

  const itemRef = (id: ItemId, ids: ItemIds): t.KeyValue.Reorder.ItemRef | undefined => {
    const index = ids.indexOf(id);
    const item = model.byId.get(id);
    if (!item || index < 0) return;
    return { id, item, index };
  };

  const onDragStart = (id: ItemId) => {
    // A click can precede onDragEnd, or even pointerup when another mouse button is held.
    dragPointerId.current = press.current?.pointerId;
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

  const onClickCapture: React.MouseEventHandler<HTMLDivElement> = (event) => {
    const pointerId = dragPointerId.current;
    if (pointerId === undefined || event.detail === 0) return;
    const native = event.nativeEvent;
    if ('pointerId' in native && native.pointerId !== pointerId) return;
    if (!toRowGestureTarget(event)) return;
    dragPointerId.current = undefined;
    event.preventDefault();
    event.stopPropagation();
  };

  const onKeyDown: React.KeyboardEventHandler<HTMLElement> = (event) => {
    if (!pointerBusy() && keyboard.move(event)) return;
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
        onPress={onPress}
        {...shell}
        onClickCapture={onClickCapture}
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
      ref={cursorRootRef}
      className={props.className}
      data-component={dataComponent}
      {...navigationProps}
      onPointerDownCapture={() => {
        // A drag may produce no click. Don’t suppress the next press instead.
        if (!press.current) dragPointerId.current = undefined;
      }}
      onKeyUpCapture={keyboard.onKeyUp}
      onBlur={keyboard.release}
      onCompositionStartCapture={keyboard.release}
      {...props.cursorRootFocusHandlers}
    >
      {props.cursorArrival && <CursorArrivalStyles />}
      <ReorderRoots.Provider value={roots}>{elItems}</ReorderRoots.Provider>
    </ReorderBase.Group>
  );
};

type RootGesture = { pressed: () => boolean; releaseKeyboard: () => void };
const ReorderRoots = React.createContext<Map<HTMLElement, RootGesture> | undefined>(undefined);

/** A mouse press can leave a containing or nested table focused. Exclude only those roots. */
function useReorderPress(ref: P['cursorRootRef'], releaseKeyboard: () => void) {
  const parent = React.useContext(ReorderRoots);
  const [roots] = React.useState(() => parent ?? new Map<HTMLElement, RootGesture>());
  const press = React.useRef<ReorderPress | undefined>(undefined);

  React.useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    roots.set(root, { pressed: () => !!press.current, releaseKeyboard });
    return () => {
      roots.delete(root);
    };
  }, [ref, roots, releaseKeyboard]);

  function overlaps(other: HTMLElement) {
    const root = ref.current;
    return root && (root.contains(other) || other.contains(root));
  }

  function onPress() {
    for (const [root, gesture] of roots) {
      if (overlaps(root)) gesture.releaseKeyboard();
    }
  }

  function pointerBusy() {
    for (const [root, gesture] of roots) {
      if (gesture.pressed() && overlaps(root)) return true;
    }
    return false;
  }

  return { roots, press, onPress, pointerBusy };
}
