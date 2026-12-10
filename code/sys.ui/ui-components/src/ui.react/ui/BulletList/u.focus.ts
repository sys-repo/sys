import type { KeyboardEvent } from 'react';
import { Is, Keyboard, type t } from './common.ts';

export function isEnabledAction(item: t.BulletList.Item | undefined) {
  return !Is.nil(item) && item.kind !== 'content' && item.enabled !== false;
}

/** Handle arrow keys from this list's focused action without changing selection. */
export function moveFocus(
  e: KeyboardEvent<HTMLLIElement>,
  items: readonly t.BulletList.Item[],
  columns: number,
  index: number,
) {
  const { key } = e;
  const horizontal = key === 'ArrowLeft' || key === 'ArrowRight';
  if (!horizontal && key !== 'ArrowUp' && key !== 'ArrowDown') return;
  if (horizontal && columns === 1) return;
  if (e.defaultPrevented || e.nativeEvent.isComposing) return;
  if (Keyboard.Is.modified(Keyboard.modifiers(e))) return;

  const cell = e.currentTarget;
  if (e.target !== cell.firstElementChild) return;
  const doc = cell.ownerDocument;
  const list = cell.parentElement;
  const view = doc.defaultView;
  if (Is.nil(list) || Is.nil(view)) return;

  // A document reports the shadow host, not the focused action within it.
  const root = cell.getRootNode();
  const scope = root instanceof view.ShadowRoot ? root : doc;
  if (e.target !== scope.activeElement) return;

  const rtl = horizontal && view.getComputedStyle(list).direction === 'rtl';
  const next = horizontal
    ? acrossColumn(items, columns, index, (key === 'ArrowRight') !== rtl ? 1 : -1)
    : alongColumns(items, columns, index, key === 'ArrowDown' ? 1 : -1);
  if (Is.nil(next)) {
    if (!horizontal) e.preventDefault(); // Stop at vertical edges without scrolling the host.
    return;
  }

  // An action cell renders the Button as its only direct element child.
  const target = list.children.item(next)?.firstElementChild;
  if (!(target instanceof view.HTMLElement)) return;
  target.focus(); // Allow focus scrolling; cancel the arrow's separate default scroll.
  if (scope.activeElement === target) e.preventDefault();
}

/** Traverse whole columns in reading order; reverse that sequence for Up. */
function alongColumns(
  items: readonly t.BulletList.Item[],
  columns: number,
  index: number,
  step: 1 | -1,
) {
  const startColumn = index % columns;
  const startRow = Math.floor(index / columns);
  for (let col = startColumn; col >= 0 && col < columns; col += step) {
    const lastRow = Math.floor((items.length - 1 - col) / columns);
    const first = col === startColumn ? startRow + step : step === 1 ? 0 : lastRow;
    for (let row = first; row >= 0 && row <= lastRow; row += step) {
      const next = row * columns + col;
      if (isEnabledAction(items[next])) return next;
    }
  }
}

/** Search the adjacent column from the current row upward. */
function acrossColumn(
  items: readonly t.BulletList.Item[],
  columns: number,
  index: number,
  step: 1 | -1,
) {
  const col = index % columns + step;
  if (col < 0 || col >= columns) return;
  const start = index + step;
  for (let next = start; next >= 0; next -= columns) {
    if (isEnabledAction(items[next])) return next;
  }
}
