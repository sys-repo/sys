import type React from 'react';
import { Keyboard, type t } from '../common.ts';
import { ownsRootShortcut } from '../m.Cursor/u/u.dom.ts';
import { isOptionOnly } from '../m.Cursor/u/u.event.ts';
import { findItem } from '../m.Cursor/u/u.resolve.ts';
import { type ReorderModel, toAdjacentReorderChange } from '../u/mod.ts';

/** Move the current direct item, never the cursor or the pointer's proposed order. */
export function moveCurrentItem(
  event: React.KeyboardEvent<HTMLElement>,
  model: ReorderModel,
  current: t.KeyValue.Cursor.Target,
  onChange: t.KeyValue.Reorder.ChangeHandler,
) {
  const { key } = event;
  if (key !== 'ArrowUp' && key !== 'ArrowDown') return false;
  if (!isOptionOnly(Keyboard.modifiers(event)) || !ownsRootShortcut(event)) return false;
  const resolved = findItem(model.items, current);
  if (!resolved || resolved.target.path.length !== 1) return false;

  // An owned key at the edge must not scroll the page.
  event.preventDefault();
  if (!event.repeat) {
    const change = toAdjacentReorderChange(model, resolved.item, key === 'ArrowUp' ? -1 : 1);
    if (change) onChange({ next: change.next });
  }
  return true;
}
