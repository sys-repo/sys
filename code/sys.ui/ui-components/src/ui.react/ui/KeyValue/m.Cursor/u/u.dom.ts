import type React from 'react';
import { DataAttr, Dom, Is, keyValueRootSelector, Obj, type t } from '../../common.ts';

/** Item and group IDs are strings, even when they look like array indices. */
export function decodeCursorTarget(path: string): t.KeyValue.Cursor.Target {
  return { path: Obj.Path.decode(path, { numeric: false }) };
}

/** Copy yields to any range. A click yields only when the range touches that item. */
export function hasNativeSelection(element: Element, scope: 'document' | 'item') {
  const doc = element.ownerDocument;
  const tree = element.getRootNode();
  if (tree !== doc && 'getSelection' in tree && Is.func(tree.getSelection)) {
    if (matches(tree.getSelection())) return true;
  }
  return matches(doc.getSelection());

  function matches(selection: Selection | null) {
    if (!selection || selection.isCollapsed) return false;
    if (scope === 'document') return true;
    for (let i = 0; i < selection.rangeCount; i++) {
      const range = selection.getRangeAt(i);
      if (!range.collapsed && range.intersectsNode(element)) return true;
    }
    return false;
  }
}

/** A nested table may have its own current item, even when the two share a model. */
export function currentItemElement(root: HTMLElement) {
  for (const el of root.querySelectorAll<HTMLElement>(`[${DataAttr.current}="true"]`)) {
    if (el.closest(keyValueRootSelector) === root) return el;
  }
}

export function cursorRoot(host?: HTMLElement) {
  return host?.querySelector<HTMLElement>(`[${DataAttr.root}]`);
}

/** Only the browsing root itself owns row shortcuts. */
export function isCursorRootFocused(root: Element | null | undefined) {
  return !Is.nil(root) && Dom.activeElement(root) === root;
}

/** A control, text selection or composing input owns its keys before a row action does. */
export function ownsRootShortcut(event: React.KeyboardEvent<HTMLElement>) {
  const root = event.currentTarget;
  return event.target === root && !event.defaultPrevented && !event.nativeEvent.isComposing &&
    isCursorRootFocused(root) && !hasNativeSelection(root, 'document');
}

export function focusCursorRoot(root: HTMLElement) {
  root.focus({ preventScroll: true });
  return isCursorRootFocused(root);
}

export function isEditable(element: Element) {
  return 'isContentEditable' in element && element.isContentEditable === true;
}

export function shouldLetKeyValueHandle(root: HTMLElement) {
  // Outside a shadow tree its activeElement is null. An outside editor still owns its keys.
  const active = Dom.activeElement(root) ?? root.ownerDocument.activeElement;
  if (!active?.isConnected || active === root.ownerDocument.body) return false;
  if (root.contains(active)) return true;
  return isEditable(active) || Dom.Interactive.Is.at(active);
}

/** Row clicks and drags yield to independent controls and nested tables, even read-only ones. */
export function toRowGestureTarget(
  event: Pick<t.ReactMouseEvent<Element>, 'currentTarget' | 'target'>,
) {
  const { currentTarget } = event;
  const target = toElement(event.target);
  if (!target || !currentTarget.contains(target)) return;
  if (target.closest(keyValueRootSelector) !== currentTarget.closest(keyValueRootSelector)) return;
  if (isEditable(target)) return;
  if (Dom.Interactive.Is.within(target, currentTarget)) return;
  // A caller can keep a control out of Tab order without yielding its press to the row.
  if (currentTarget.contains(target.closest('[tabindex="-1"]'))) return;
  return target;
}

export function toElement(target: EventTarget | null): Element | undefined {
  if (!target) return undefined;
  const node = target as Partial<Node> & Partial<Element>;
  if (node.nodeType === 1 && node.closest) return node as Element;
  return node.parentElement ?? undefined;
}
