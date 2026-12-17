import type React from 'react';
import { DataAttr, Dom, Reorder as ReorderBase, useDragControls } from '../common.ts';
import { toElement } from '../m.Cursor/u/u.dom.ts';

type ItemProps = React.ComponentProps<typeof ReorderBase.Item<string, 'div'>>;

/** Choose where a drag may start without intercepting the caller's pointer events. */
export function ReorderItem(props: ItemProps) {
  const controls = useDragControls();
  const onPointerDown: React.PointerEventHandler<HTMLDivElement> = (event) => {
    const target = toElement(event.target);
    if (!target || !event.currentTarget.contains(target) || event.defaultPrevented) return;
    if (event.button !== 0 || event.isPrimary === false) return;
    if (Dom.Interactive.Is.within(target, event.currentTarget)) return;
    if ('isContentEditable' in target && target.isContentEditable) return;
    if (event.pointerType === 'mouse') {
      const cell = target.closest(`[${DataAttr.selectableCell}]`);
      if (cell && event.currentTarget.contains(cell)) return;
      // Claim the press before a drag crosses a sibling that allows native selection.
      event.preventDefault();
    }
    controls.start(event);
  };

  // Disabling Motion's listener also drops its vertical drag surface defaults.
  return (
    <ReorderBase.Item
      {...props}
      dragControls={controls}
      dragListener={false}
      draggable={false}
      style={{
        ...props.style,
        touchAction: 'pan-x',
        userSelect: 'none',
        WebkitUserSelect: 'none',
        WebkitTouchCallout: 'none',
      }}
      onPointerDown={onPointerDown}
    />
  );
}
