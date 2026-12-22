import React from 'react';
import { Keyboard, type t } from '../../common.ts';
import { toEntryChange } from '../m/m.Cursor.u.ts';
import { cursorRoot, focusCursorRoot, shouldLetKeyValueHandle } from './u.dom.ts';
import { isOptionEnter } from './u.event.ts';
import { toScope } from './u.resolve.ts';

/**
 * Hook: host-owned keyboard entry into a rendered KeyValue cursor root.
 *
 * Listens for host/global `Option+Enter` only while enabled. Focused-root
 * cursor grammar remains owned by `KeyValue.UI`.
 */
export function useEntry<T extends HTMLElement = HTMLDivElement>(
  args: t.KeyValue.Cursor.Keyboard.EntryArgs<T> = {},
): t.KeyValue.Cursor.Keyboard.EntryHook<T> {
  const fallbackRef = React.useRef<T>(null);
  const ref = args.ref ?? fallbackRef;
  const { cursor, enabled = true, items = [] } = args;

  React.useEffect(() => {
    if (!enabled) return;
    if (!cursor || cursor.enabled === false) return;
    if (cursor.entry === false) return;
    if (!cursor.onChange) return;

    // Pattern subscriptions replay the held chord. Only a new press may enter the table.
    const last = Keyboard.Monitor.state.last;
    const life = Keyboard.on('ALT + Enter', (e) => {
      const { event } = e;
      if (event === last || !event.is.down || event.is.handled) return;
      if (!isOptionEnter(event.keypress)) return;
      const root = cursorRoot(ref.current ?? undefined);
      if (!root) return;
      if (shouldLetKeyValueHandle(root)) return;

      const focused = focusCursorRoot(root);
      const entered = enterFirstCursorItem({ cursor, items });
      if (focused || entered) {
        e.preventDefault();
        e.stopKeyboardPropagation();
      }
    });

    return () => life.dispose();
  }, [cursor, enabled, items, ref]);

  return { ref };
}

/**
 * Helpers:
 */
function enterFirstCursorItem(args: {
  readonly cursor: t.KeyValue.Cursor.Props;
  readonly items: readonly t.KeyValue.Item[];
}) {
  const { cursor, items } = args;
  const model = cursor.model ?? {};
  if (model.current) return false;

  const target = toScope(items, []).items[0]?.target;
  if (!target) return false;

  const change = toEntryChange({ entry: 'option-enter', model, items, target });
  if (!change) return false;

  cursor.onChange?.(change);
  return true;
}
