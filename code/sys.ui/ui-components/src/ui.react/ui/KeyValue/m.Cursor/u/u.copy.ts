import type React from 'react';
import { Keyboard, type t } from '../../common.ts';
import { isRow } from '../../u/u.is.ts';
import { isCursorRootFocused } from './u.affordance.ts';
import { hasNativeSelection } from './u.dom.ts';
import { findItem } from './u.resolve.ts';

/** Claim Copy only at the focused root and only for its resolved row action. */
export function copyCurrentRow(
  event: React.KeyboardEvent<HTMLElement>,
  items: readonly t.KeyValue.Item[],
  current?: t.KeyValue.Cursor.Target,
) {
  const { currentTarget: root, target, key, nativeEvent } = event;
  if (!current || target !== root) return false;
  if (event.defaultPrevented || nativeEvent.isComposing) return false;

  const modifiers = Keyboard.modifiers(event);
  if (!Keyboard.Is.copy({ key, modifiers })) return false;
  if (modifiers.alt || (modifiers.ctrl && modifiers.meta)) return false;
  if (!isCursorRootFocused(root) || hasNativeSelection(root, 'document')) return false;

  const row = findItem(items, current)?.item;
  if (!row || !isRow(row) || !row.copy) return false;

  event.preventDefault();
  if (!event.repeat) void row.copy.onCopy();
  return true;
}
