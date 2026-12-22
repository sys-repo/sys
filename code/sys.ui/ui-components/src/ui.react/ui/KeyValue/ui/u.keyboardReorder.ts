import React from 'react';
import { Keyboard, type t } from '../common.ts';
import { ownsRootShortcut } from '../m.Cursor/u/u.dom.ts';
import { isOptionOnly } from '../m.Cursor/u/u.event.ts';
import { type ReorderModel, toAdjacentReorderChange } from '../u/mod.ts';

/** The root owns one held arrow. Only the rendered model owns order. */
export function useKeyboardReorder(
  model: ReorderModel,
  current: t.KeyValue.Item | undefined,
  onChange: t.KeyValue.Reorder.ChangeHandler,
) {
  const held = React.useRef<'ArrowUp' | 'ArrowDown' | undefined>(undefined);
  const release = React.useCallback(() => {
    held.current = undefined;
  }, []);

  // A host may rebuild the item on every move. Losing either identity ends the hold,
  // even if the same IDs return before the next repeat.
  const reorderId = current && model.ids[model.items.indexOf(current)];
  React.useLayoutEffect(() => release, [release, current?.id, reorderId]);

  const onKeyUp: React.KeyboardEventHandler<HTMLElement> = (event) => {
    if (!held.current) return;
    if (event.key === held.current || !isOptionOnly(Keyboard.modifiers(event))) release();
  };

  function move(event: React.KeyboardEvent<HTMLElement>) {
    const { key } = event;
    const arrow = key === 'ArrowUp' || key === 'ArrowDown';
    const shortcut = arrow && isOptionOnly(Keyboard.modifiers(event));
    if (!current || !shortcut || !ownsRootShortcut(event)) {
      release();
      return false;
    }
    if (event.repeat && held.current !== key) return false;

    // Claim the press even at an edge, without wrapping or scrolling.
    held.current = key;
    event.preventDefault();
    const change = toAdjacentReorderChange(model, current, key === 'ArrowUp' ? -1 : 1);
    if (change) onChange({ next: change.next });
    return true;
  }

  return { move, onKeyUp, release };
}
