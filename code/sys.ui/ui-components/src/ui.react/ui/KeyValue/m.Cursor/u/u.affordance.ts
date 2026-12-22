import React from 'react';
import { Color, DataAttr, keyValueRootSelector, type t } from '../../common.ts';
import { toEntryChange } from '../m/m.Cursor.u.ts';
import {
  activeElementInScope,
  currentItemElement,
  decodeCursorTarget,
  focusCursorRoot,
} from './u.dom.ts';
import { eql } from './u.resolve.ts';
import { useTabTraversal } from './u.tab.ts';

type FocusHandler = React.FocusEventHandler<HTMLElement>;

export type Handoff = {
  readonly target: EventTarget;
  readonly path: string;
  readonly destination: t.KeyValue.Cursor.Target;
};

/** Stop at the nearest item, even if it has no address. Copy is not item content. */
function contentOwner(root: HTMLElement, active: Element | null) {
  if (active?.closest(keyValueRootSelector) !== root) return null;
  if (active.closest(`[${DataAttr.copySlot}]`)) return null;
  return active.closest<HTMLElement>(`[${DataAttr.boundary}]`);
}

/** A control may have moved focus before the key reached the table. */
export function focusedContent(root: HTMLElement, target: EventTarget) {
  const active = activeElementInScope(root);
  if (active && active === target) return contentOwner(root, active);
}

/** Resume browsing without replaying the table's focus animation. */
export function resumeCursorRoot(root: HTMLElement) {
  if (!focusCursorRoot(root)) return false;
  root.style.animationName = 'none';
  return true;
}

/** Focus can request a location. Only the adopted item gets the active fill. */
export function useCursorAffordance(args: {
  theme: t.Color.Theme;
  ref: React.RefObject<HTMLElement | null>;
  hasLocalCurrent: boolean;
  items: t.KeyValue.Item[];
  cursor?: t.KeyValue.Cursor.Props;
}) {
  const { theme, ref, hasLocalCurrent, items, cursor } = args;
  const focused = Color.alpha(Color.BLUE, theme.is.light ? 0.12 : 0.17);
  const blurred = Color.alpha(theme.fg, theme.is.light ? 0.04 : 0.08);

  const tab = useTabTraversal();
  const pending = React.useRef<Handoff | undefined>(undefined);
  const [, checkAdoption] = React.useReducer((n: number) => n + 1, 0);

  // Check only the key event's commit, even when the host declines and does not redraw.
  function prepareHandoff(request: Handoff) {
    pending.current = request;
    checkAdoption();
  }

  React.useLayoutEffect(() => {
    const request = pending.current;
    pending.current = undefined;
    const root = ref.current;
    if (!root || !hasLocalCurrent) return;
    if (request && cursor && root.hasAttribute(DataAttr.root)) {
      const { target, path, destination } = request;
      const origin = focusedContent(root, target)?.getAttribute(DataAttr.cursorPath);
      if (origin === path && eql(cursor.model?.current, destination)) resumeCursorRoot(root);
    }
    paint(root, focusOwner(root, activeElementInScope(root)));
  });

  const onFocusCapture: FocusHandler = ({ currentTarget: root, target }) => {
    if (activeElementInScope(root) !== target) return;
    const owner = focusOwner(root, target);
    if (!owner) return;
    paint(root, owner);
    if (owner === root) {
      const canCueReturn = hasLocalCurrent && root.hasAttribute(DataAttr.root);
      root.toggleAttribute(DataAttr.focusReturn, canCueReturn);
      return;
    }
    if (!cursor?.onChange || owner.hasAttribute(DataAttr.current)) return;
    const path = owner.getAttribute(DataAttr.cursorPath);
    if (!path) return;
    const change = toEntryChange({
      entry: 'focus',
      model: cursor.model ?? {},
      items,
      target: decodeCursorTarget(path),
    });
    if (change) cursor.onChange(change);
  };

  const onBlurCapture: FocusHandler = (event) => {
    const { currentTarget: root, target } = event;
    pending.current = undefined;
    tab.onBlurCapture(event);
    if (target === root) {
      root.removeAttribute(DataAttr.focusReturn);
      root.style.removeProperty('animation-name');
    }
    paint(root, null);
  };

  const onKeyDownCapture = cursor && hasLocalCurrent ? tab.onKeyDownCapture : undefined;
  const handlers = { onFocusCapture, onBlurCapture, onKeyDownCapture };
  return { fill: blurred, handlers, prepareHandoff, onTab: tab.onTab };

  function focusOwner(root: HTMLElement, active: Element | null) {
    if (active === root) return root;
    return cursor && root.hasAttribute(DataAttr.root) ? contentOwner(root, active) : null;
  }

  function paint(root: HTMLElement, owner: HTMLElement | null) {
    if (!hasLocalCurrent) return;
    const el = currentItemElement(root);
    if (el) el.style.backgroundColor = owner === root || owner === el ? focused : blurred;
  }
}
