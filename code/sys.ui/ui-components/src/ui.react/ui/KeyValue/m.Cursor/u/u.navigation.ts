import type React from 'react';
import { DataAttr, Keyboard, Obj, type t } from '../../common.ts';
import { focusedContent, type Handoff, resumeCursorRoot } from './u.affordance.ts';
import { hasPageBlocks } from './u.block.ts';
import { copyCurrentRow, type CurrentCopy } from './u.copy.ts';
import { decodeCursorTarget, isCursorRootFocused, ownsRootShortcut } from './u.dom.ts';
import {
  hasNativeEscape,
  navigationMode,
  toKeyboardEntryChange,
  toNavigationChange,
  toNavigationIntent,
} from './u.event.ts';
import { eql, findItem, isRowTarget, itemsAtScope } from './u.resolve.ts';

export type Handler = React.KeyboardEventHandler<HTMLElement>;

export type HandlerArgs = {
  readonly items: t.KeyValue.Item[];
  readonly cursor?: t.KeyValue.Cursor.Props;
  readonly enabled: boolean;
  readonly hasLocalCurrent: boolean;
  readonly currentCopy: CurrentCopy;
  readonly prepareHandoff: (request: Handoff) => void;
  readonly onTab: Handler;
};

export type RootProps = {
  readonly [DataAttr.root]?: 'true';
  readonly tabIndex?: 0;
  readonly onKeyDown?: Handler;
};

export type CursorRootArgs = {
  readonly current: HTMLElement;
  readonly cursor: t.KeyValue.Cursor.Props;
};

/** Handle cursor navigation and Copy at the keyboard-enabled root. */
export function toCursorKeyHandler(args: HandlerArgs): Handler | undefined {
  const { cursor, items, enabled, prepareHandoff, onTab } = args;
  const canHandoff = enabled && cursor?.entry !== false;

  if (!cursor || cursor.enabled === false) return undefined;
  if (!navigationMode(cursor.navigation)) return undefined;
  if (!cursor.onChange) return undefined;

  return (event) => {
    const model = cursor.model ?? {};
    // A shared cursor can retain another table's path without giving this root a position.
    const current = args.hasLocalCurrent ? model.current : undefined;
    const { currentTarget: root, target, key } = event;
    if (key === 'Tab') {
      if (canHandoff && current) onTab(event);
      return;
    }
    if (key === 'Escape') {
      if (!current || event.defaultPrevented || event.nativeEvent.isComposing) return;
      if (Keyboard.Is.modified(Keyboard.modifiers(event))) return;
      if (target !== root) {
        if (!canHandoff || event.repeat || hasNativeEscape(event)) return;
        if (!focusedContent(root, target)?.hasAttribute(DataAttr.current)) return;
        if (resumeCursorRoot(root)) event.preventDefault();
        return;
      }
      // Holding the same key must not also exit the row or its enclosing groups.
      if (event.repeat) return event.preventDefault();
    }
    if (enabled && copyCurrentRow(event, args.currentCopy)) return;

    const entry = toKeyboardEntryChange({ event, entry: cursor.entry, model, items });
    if (entry) {
      event.preventDefault();
      cursor.onChange?.(entry);
      return;
    }

    let intent = toNavigationIntent(event, cursor.navigation);
    if (!intent || (model.current && !isRowTarget(model.current))) return;

    if (target !== root) {
      if (!canHandoff) return;
      const path = focusedContent(root, target)?.getAttribute(DataAttr.cursorPath);
      if (!path) return;
      const origin = findItem(items, decodeCursorTarget(path))?.target;
      if (!origin) return;
      const change = toNavigationChange({ model, items, origin, intent });
      const destination = change?.next.current;
      if (!change || !destination) return;
      event.preventDefault();
      // Focus entry may have been declined while the requested sibling is already current.
      if (eql(model.current, destination)) {
        resumeCursorRoot(root);
        return;
      }
      prepareHandoff({ target, path, destination });
      cursor.onChange?.(change);
      return;
    }

    if (!current) {
      if (cursor.entry === false || !isCursorRootFocused(root)) return;

      const { name } = intent.command;
      if (name === 'cursor:enter') {
        intent = { ...intent, command: { name: 'cursor:first', payload: {} } };
      } else if (name !== 'cursor:next' && name !== 'cursor:previous') return;
    }

    const paging = key === 'PageUp' || key === 'PageDown';
    if (paging) {
      if (!current || !ownsRootShortcut(event)) return;
      const path = Obj.Path.slice(current.path, 0, -1);
      if (!hasPageBlocks(itemsAtScope(items, path))) return;
    }
    const change = toNavigationChange({ model, items, intent, origin: current });
    if (change || (current && !paging)) event.preventDefault();
    if (change) cursor.onChange?.(change);
  };
}

/** Keep the cursor root in the native tab order when keyboard navigation is available. */
export function toNavigationRootProps(handler?: Handler): RootProps {
  return {
    [DataAttr.root]: handler ? 'true' : undefined,
    tabIndex: handler ? 0 : undefined,
    onKeyDown: handler,
  };
}

/** Move DOM focus to the nearest KeyValue cursor root after cursor entry succeeds. */
export function focusCursorRoot(args: CursorRootArgs) {
  if (!navigationMode(args.cursor.navigation)) return;
  const root = args.current.closest(`[${DataAttr.root}]`) as Pick<HTMLElement, 'focus'> | null;
  root?.focus?.({ preventScroll: true });
}
