import { DataAttr, Dom, Is, keyValueRootSelector, type t } from '../../common.ts';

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

export function cursorRoot(host?: HTMLElement) {
  return host?.querySelector<HTMLElement>(`[${DataAttr.root}]`);
}

export function activeElementWithin(root: HTMLElement): Element | undefined {
  const active = globalThis.document?.activeElement;
  if (!active) return undefined;
  return active === root || root.contains(active) ? active : undefined;
}

export function focusCursorRoot(root: HTMLElement) {
  root.focus({ preventScroll: true });
  return globalThis.document?.activeElement === root;
}

export function shouldLetKeyValueHandle(root: HTMLElement) {
  const active = globalThis.document?.activeElement;
  if (!active) return false;
  if (!active.isConnected) return false;
  if (active === root || root.contains(active)) return true;
  if (active === globalThis.document?.body) return false;
  return Dom.Interactive.Is.at(active);
}

export function isInteractiveElement(element: Element, cursorRoot: Element | null): boolean {
  return Dom.Interactive.Is.at(element, { ignore: cursorRoot });
}

/** Row clicks and drags yield to independent controls and nested tables, even read-only ones. */
export function toRowGestureTarget(
  event: Pick<t.ReactMouseEvent<Element>, 'currentTarget' | 'target'>,
) {
  const { currentTarget } = event;
  const target = toElement(event.target);
  if (!target || !currentTarget.contains(target)) return;
  if (target.closest(keyValueRootSelector) !== currentTarget.closest(keyValueRootSelector)) return;
  if (Dom.Interactive.Is.within(target, currentTarget)) return;
  return target;
}

export function toElement(target: EventTarget | null): Element | undefined {
  if (!target) return undefined;
  const node = target as Partial<Node> & Partial<Element>;
  if (node.nodeType === 1 && node.closest) return node as Element;
  return node.parentElement ?? undefined;
}
