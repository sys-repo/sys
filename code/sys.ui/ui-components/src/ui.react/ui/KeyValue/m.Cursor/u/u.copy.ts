import type React from 'react';
import { Keyboard, type t } from '../../common.ts';
import { ownsRootShortcut } from './u.dom.ts';

/** Only the rendered row matching this root's full cursor path publishes here. */
export type CurrentCopy = React.RefObject<t.CopyButton.Action['activate'] | null>;

/** Claim Copy only at the focused root and only for its resolved row action. */
export function copyCurrentRow(
  event: React.KeyboardEvent<HTMLElement>,
  currentCopy: CurrentCopy,
) {
  const activate = currentCopy.current;
  if (!activate) return false;
  const modifiers = Keyboard.modifiers(event);
  if (!Keyboard.Is.copy({ key: event.key, modifiers })) return false;
  if (modifiers.alt || (modifiers.ctrl && modifiers.meta)) return false;
  if (!ownsRootShortcut(event)) return false;

  event.preventDefault();
  if (!event.repeat) void activate();
  return true;
}
