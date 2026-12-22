import React from 'react';
import type { t } from '../../common.ts';
import { cursorRoot, isCursorRootFocused } from './u.dom.ts';
import { isOptionEnter } from './u.event.ts';
import { insertAfter } from './u.insert.ts';

/**
 * Hook: host-owned keyboard insertion after the current KeyValue cursor target.
 *
 * Only the focused browsing root can request insertion. Hosts own the item factory and state.
 */
export function useInsertAfter<T extends HTMLElement = HTMLDivElement>(
  args: t.KeyValue.Cursor.Keyboard.InsertAfterArgs<T> = {},
): t.KeyValue.Cursor.Keyboard.InsertAfterHook<T> {
  const fallbackRef = React.useRef<T>(null);
  const ref = args.ref ?? fallbackRef;
  const { cursor, enabled = true, items = [], createItem, onChange } = args;
  const itemsRef = React.useRef<readonly t.KeyValue.Item[]>(items);
  const itemsPropRef = React.useRef<readonly t.KeyValue.Item[]>(items);
  if (itemsPropRef.current !== items) {
    itemsPropRef.current = items;
    itemsRef.current = items;
  }

  React.useLayoutEffect(() => {
    const current = cursor?.model?.current;
    if (!enabled || cursor?.enabled === false || !current || !createItem || !onChange) return;

    // Listen at the host, not to a replayed global chord. Focus can change during capture.
    const host = ref.current;
    if (!host) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || !isOptionEnter(event)) return;
      const root = cursorRoot(host);
      if (event.target !== root || !isCursorRootFocused(root)) return;

      const change = insertAfter({ items: itemsRef.current, current, createItem });
      if (!change) return;

      itemsRef.current = change.next;
      event.preventDefault();
      onChange(change);
    };
    host.addEventListener('keydown', onKeyDown);
    return () => host.removeEventListener('keydown', onKeyDown);
  });

  return { ref };
}
