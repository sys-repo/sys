import React from 'react';
import { DataAttr, Reorder as ReorderBase, useDragControls } from '../common.ts';
import { toRowGestureTarget } from '../m.Cursor/u/u.dom.ts';

type DragControls = ReturnType<typeof useDragControls>;
export type ReorderPress = {
  readonly controls: DragControls;
  readonly cancel: () => void;
  readonly pointerId: number;
};

type ItemProps = React.ComponentProps<typeof ReorderBase.Item<string, 'div'>> & {
  press: React.RefObject<ReorderPress | undefined>;
  onPress: () => void;
};

/** Choose where a drag may start without intercepting the caller's pointer events. */
export function ReorderItem({ press, onPress, ...props }: ItemProps) {
  const controls = useDragControls();
  React.useLayoutEffect(() => {
    // Cancel before the child unsubscribes: Motion retains active pans across unmount.
    return () => {
      if (press.current?.controls === controls) press.current.cancel();
    };
  }, [controls, press]);

  const onPointerDown: React.PointerEventHandler<HTMLDivElement> = (event) => {
    if (press.current) return;
    if (event.defaultPrevented || event.button !== 0 || event.isPrimary === false) return;
    const target = toRowGestureTarget(event);
    if (!target) return;
    if (event.pointerType === 'mouse') {
      const cell = target.closest(`[${DataAttr.selectableCell}]`);
      if (cell && event.currentTarget.contains(cell)) return;
      // Claim the press before a drag crosses a sibling that allows native selection.
      event.preventDefault();
    }
    onPress();
    startPress(event, press, controls);
  };

  // Disabling Motion's listener also drops its vertical drag surface defaults.
  const style: ItemProps['style'] = {
    ...props.style,
    touchAction: 'pan-x',
    userSelect: 'none',
    WebkitUserSelect: 'none',
    WebkitTouchCallout: 'none',
  };
  return (
    <ReorderBase.Item
      {...props}
      dragControls={controls}
      dragListener={false}
      draggable={false}
      style={style}
      onPointerDown={onPointerDown}
    />
  );
}

/** Motion schedules drag start and never reports a drag end for a click. Track the press itself. */
function startPress(event: React.PointerEvent, press: ItemProps['press'], controls: DragControls) {
  const { pointerId } = event;
  const win = event.currentTarget.ownerDocument.defaultView;
  if (!win) return;
  press.current = { controls, cancel, pointerId };
  controls.start(event);
  // Observe after Motion queues movement or handles a normal release, even outside the table.
  win.addEventListener('pointermove', move, true);
  win.addEventListener('pointerup', end, true);
  win.addEventListener('pointercancel', end, true);
  win.addEventListener('blur', stop);

  function move(e: PointerEvent) {
    if (e.pointerId === pointerId || e.isPrimary === false) return;
    // Motion filters primary pointers, not IDs. Stop before a competing device's queued frame.
    controls.stop();
    // Keep the keyboard reserved until the original pointer is released.
    win?.removeEventListener('pointermove', move, true);
  }

  function end(e: PointerEvent) {
    if (e.pointerId !== pointerId) return;
    // Motion ignores a chorded mouse release if a secondary button was released last.
    if (e.button > 0 || e.isPrimary === false) return stop();
    release();
  }

  function stop() {
    controls.stop();
    release();
  }

  function cancel() {
    controls.cancel();
    release();
  }

  function release() {
    press.current = undefined;
    win?.removeEventListener('pointermove', move, true);
    win?.removeEventListener('pointerup', end, true);
    win?.removeEventListener('pointercancel', end, true);
    win?.removeEventListener('blur', stop);
  }
}
