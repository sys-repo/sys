import React from 'react';
import { DataAttr, Keyboard, keyValueRootSelector, Time } from '../../common.ts';
import { activeElementInScope, currentItemElement, isCursorRootFocused } from './u.dom.ts';

type KeyHandler = React.KeyboardEventHandler<HTMLElement>;

/** A native return through the root must keep going out, even after declined focus entry. */
export function useTabTraversal() {
  const backingOut = React.useRef(false);

  // Observe direction before a nested control can stop propagation. It need not own our cursor.
  const onKeyDownCapture: KeyHandler = (event) => {
    const { currentTarget: root, target, key } = event;
    if (key === 'Shift') return;
    if (key !== 'Tab' || !event.shiftKey) {
      backingOut.current = false;
      return;
    }
    if (target === root || !isPlainTab(event)) return;
    const active = activeElementInScope(root);
    backingOut.current = active === target && root.contains(active);
  };

  const onBlurCapture: React.FocusEventHandler<HTMLElement> = (event) => {
    if (event.relatedTarget !== event.currentTarget) backingOut.current = false;
  };

  const onTab: KeyHandler = (event) => {
    const { currentTarget: root, target, shiftKey } = event;
    if (target !== root || !isPlainTab(event) || (shiftKey && backingOut.current)) return;
    if (isCursorRootFocused(root)) tabFromCurrentItem(event, shiftKey);
  };
  return { onKeyDownCapture, onBlurCapture, onTab };
}

function isPlainTab(event: React.KeyboardEvent<HTMLElement>) {
  const { alt, ctrl, meta } = Keyboard.modifiers(event);
  return !alt && !ctrl && !meta && !event.defaultPrevented && !event.nativeEvent.isComposing;
}

/** Both directions start immediately before the browsed item, never at a remembered control. */
function tabFromCurrentItem(event: React.KeyboardEvent<HTMLElement>, shift: boolean) {
  const root = event.currentTarget;

  const earlier: Element[] = [];
  let item: Element | null | undefined = currentItemElement(root);
  while (item && item !== root) {
    for (let el = item.previousElementSibling; el; el = el.previousElementSibling) {
      if (!el.hasAttribute(DataAttr.boundary) || el.hasAttribute('inert')) continue;
      if (shift) {
        if (focusLastStop(root, el)) return event.preventDefault();
      } else {
        el.setAttribute('inert', '');
        earlier.push(el);
      }
    }
    item = item.parentElement;
  }
  if (!earlier.length) return;

  // Forward Tab is native. Restore before focus arrives, or if a later handler cancels Tab.
  const fallback = Time.delay(0, restore);
  root.addEventListener('blur', restore);
  function restore() {
    fallback.cancel();
    root.removeEventListener('blur', restore);
    for (const el of earlier) el.removeAttribute('inert');
  }
}

/** Native Shift+Tab from the root would skip every item, including this preceding one. */
function focusLastStop(root: HTMLElement, item: Element) {
  const nodes = item.querySelectorAll<HTMLElement>('*');
  for (let i = nodes.length - 1; i >= 0; i--) {
    const el = nodes[i];
    // Positive indices precede the root in the browser's tab order.
    if (el.tabIndex !== 0) {
      const editor = el.isContentEditable && !el.parentElement?.isContentEditable;
      if (!editor || el.hasAttribute('tabindex')) continue;
    }
    if (el.closest(keyValueRootSelector) !== root) continue;
    if (el.closest(`[${DataAttr.copySlot}], [inert], [hidden]`)) continue;
    if (el.matches(':disabled, [aria-disabled="true"], input[type="hidden"]')) continue;
    // If no radio is checked the whole group is :indeterminate; enter at its last stop.
    if (el.matches('input[type="radio"]') && !el.matches(':checked, :indeterminate')) continue;
    if (el.checkVisibility?.({ visibilityProperty: true }) === false) continue;
    el.focus();
    // A failed focus must not trap the user. Respect a control that redirects focus, too.
    if (!isCursorRootFocused(root)) return true;
  }
  return false;
}
