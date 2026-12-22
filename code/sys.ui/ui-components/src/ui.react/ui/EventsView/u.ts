import type { KeyboardEvent } from 'react';
import { Dom, Keyboard, Num } from './common.ts';

export function shownCount(total: number, tail?: number) {
  return Num.Is.finite(tail) ? Math.min(total, Math.max(0, Math.floor(tail))) : total;
}

/** Read the newest supplied occurrences first without reordering the input. */
export function newest<E>(items: readonly E[], count: number): E[] {
  return items.slice(items.length - count).reverse();
}

/** Request disclosure only from the focused control immediately inside its key handler. */
export function requestDisclosureArrow(
  e: KeyboardEvent<HTMLElement>,
  key: 'ArrowLeft' | 'ArrowRight',
  request: () => void,
) {
  if (e.key !== key || e.defaultPrevented || e.nativeEvent.isComposing) return;
  if (Keyboard.Is.modified(Keyboard.modifiers(e))) return;
  const { currentTarget, target } = e;
  if (target !== currentTarget.firstElementChild) return;
  if (Dom.activeElement(currentTarget) !== target) return;
  e.preventDefault();
  if (!e.repeat) request();
}
