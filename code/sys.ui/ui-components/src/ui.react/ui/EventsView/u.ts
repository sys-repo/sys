import type { KeyboardEvent } from 'react';
import { Keyboard, Num } from './common.ts';

export function shownCount(total: number, tail?: number) {
  return Num.Is.finite(tail) ? Math.min(total, Math.max(0, Math.floor(tail))) : total;
}

/** Read the newest supplied occurrences first without reordering the input. */
export function newest<E>(items: readonly E[], count: number): E[] {
  return items.slice(items.length - count).reverse();
}

/** Read focus in the element's tree without retargeting it to a shadow host. */
export function activeElementInScope(element: Element): Element | null {
  const root = element.getRootNode();
  const doc = element.ownerDocument;
  if (root === doc) return doc.activeElement;
  const view = doc.defaultView;
  return view && root instanceof view.ShadowRoot ? root.activeElement : null;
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
  if (activeElementInScope(currentTarget) !== target) return;
  e.preventDefault();
  if (!e.repeat) request();
}
