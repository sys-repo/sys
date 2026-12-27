import type { KeyboardEvent } from 'react';
import { Dom, Is, Keyboard, Num, type t } from './common.ts';

export function shownCount(total: number, tail?: number) {
  return Num.Is.finite(tail) ? Math.min(total, Math.max(0, Math.floor(tail))) : total;
}

/** Read the newest supplied occurrences first without reordering the input. */
export function newest<E>(items: readonly E[], count: number): E[] {
  return items.slice(items.length - count).reverse();
}

/** Resolve the policy now, but read event kinds and touch the clipboard only on activation. */
export function copyWriter<E extends t.EventWithKind>(
  { items, copy }: t.EventsView.Props<E>,
): t.EventsView.OnCopy<E> | undefined {
  if (!copy || !items.length) return;
  if (Is.func(copy)) return copy;
  return (request) => {
    const text = request.scope === 'event'
      ? request.event.kind
      : request.items.map((event) => event.kind).join('\n');
    return navigator.clipboard.writeText(text);
  };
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
