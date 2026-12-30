import type React from 'react';
import { DataAttr, Keyboard, type t } from '../../common.ts';
import { Cursor } from '../mod.ts';
import { toEntryChange } from '../m/m.Cursor.u.ts';
import {
  hasNativeSelection,
  isCursorRootFocused,
  isEditable,
  toElement,
  toRowGestureTarget,
} from './u.dom.ts';
import { isRowTarget } from './u.resolve.ts';

export type EntryEvent = Pick<
  React.MouseEvent<Element>,
  | 'altKey'
  | 'ctrlKey'
  | 'metaKey'
  | 'shiftKey'
  | 'button'
  | 'currentTarget'
  | 'defaultPrevented'
  | 'target'
>;

export type NavigationEvent = Pick<
  React.KeyboardEvent<HTMLElement>,
  | 'altKey'
  | 'ctrlKey'
  | 'metaKey'
  | 'shiftKey'
  | 'currentTarget'
  | 'defaultPrevented'
  | 'key'
  | 'target'
>;

export type NavigationIntent = {
  readonly navigation: t.KeyValue.Cursor.NavigationMode;
  readonly key: t.KeyValue.Cursor.NavigationKey;
  readonly command: t.KeyValue.Cursor.Command<t.KeyValue.Cursor.NavigationCommandName>;
};

export function entryMode(
  input?: t.KeyValue.Cursor.Entry,
): t.KeyValue.Cursor.EntryMode | undefined {
  if (input === false) return undefined;
  return input ?? 'option-click';
}

export function navigationMode(
  input?: t.KeyValue.Cursor.Navigation,
): t.KeyValue.Cursor.NavigationMode | undefined {
  if (input === false) return undefined;
  return input ?? 'keyboard';
}

export function isCursorEntryClick(event: EntryEvent, input?: t.KeyValue.Cursor.Entry): boolean {
  const mode = entryMode(input);
  if (!mode) return false;
  if (event.defaultPrevented) return false;
  if (event.button !== 0) return false;
  if (mode === 'option-click' && !isOptionClick(event)) return false;
  return true;
}

export function shouldEnter(event: EntryEvent, input?: t.KeyValue.Cursor.Entry): boolean {
  return isCursorEntryClick(event, input) && ownsRowClick(event);
}

export function shouldRetarget(
  event: EntryEvent,
  { current }: t.KeyValue.Cursor.Model,
): boolean {
  if (!current || !isRowTarget(current)) return false;
  return isPlainPrimaryClick(event) && ownsRowClick(event);
}

/** Some native dismissals happen after keydown, without a control calling preventDefault. */
export function hasNativeEscape(event: NavigationEvent) {
  const el = toElement(event.target);
  if (!el) return false;
  if (el.matches('input[type="search"]') && 'value' in el && el.value) return true;
  if (el.matches('select, input[list]')) return true;
  return hasNativePopup(event.currentTarget, el);
}

function hasNativePopup(root: HTMLElement, el: Element) {
  // A native popover can leave focus on its trigger, outside the popup itself.
  const trigger = el.closest<HTMLButtonElement | HTMLInputElement>('button, input');
  if (trigger?.popoverTargetElement?.matches(':popover-open')) return true;
  return root.contains(el.closest('dialog[open], [popover]'));
}

/** Only simple actions yield plain arrows. Editors and local composites keep their keys. */
function canYieldArrow(event: React.KeyboardEvent<HTMLElement>) {
  if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return false;
  if (event.nativeEvent.isComposing) return false;
  if (Keyboard.Is.modified(Keyboard.modifiers(event))) return false;
  const el = toElement(event.target);
  if (!el || el.matches('select, textarea, :disabled, [aria-disabled="true"]')) return false;
  const button = el.matches('input[type="button"], input[type="submit"], input[type="reset"]');
  if (el.matches('input') && !button && !el.matches('input[type="checkbox"][role="switch"]')) {
    return false;
  }
  if (el.hasAttribute('role')) {
    if (!el.matches('[role="link"], [role="button"], [role="switch"]')) return false;
  } else if (!button && !el.matches('a[href], button')) return false;

  if (isEditable(el)) return false;
  const local = el.closest([
    '[aria-haspopup]:not([aria-haspopup="false"])',
    '[aria-activedescendant]',
    '[role="combobox"], [role="listbox"], [role="grid"], [role="treegrid"]',
    '[role="menu"], [role="menubar"], [role="radiogroup"], [role="tree"]',
    '[role="tablist"], [role="toolbar"], [role="textbox"], [role="spinbutton"]',
  ].join(','));
  return !event.currentTarget.contains(local) && !hasNativePopup(event.currentTarget, el) &&
    !hasNativeSelection(el, 'document');
}

export function isOptionEnter(event: t.Keyboard.Keypress.Props | KeyboardEvent) {
  if (event.key !== 'Enter' || event.repeat || event.isComposing) return false;
  return isOptionOnly(Keyboard.modifiers(event));
}

export function toKeyboardEntryChange(args: {
  readonly event: React.KeyboardEvent<HTMLElement>;
  readonly entry?: t.KeyValue.Cursor.Entry;
  readonly model: t.KeyValue.Cursor.Model;
  readonly items: t.KeyValue.Item[];
}): t.KeyValue.Cursor.EntryChange | undefined {
  if (args.entry === false) return undefined;
  const { event } = args;
  if (args.model.current || event.defaultPrevented || !isOptionEnter(event.nativeEvent)) return;
  if (event.target !== event.currentTarget || !isCursorRootFocused(event.currentTarget)) return;
  const target = Cursor.scope(args.items).items[0]?.target;
  if (!target) return undefined;
  return toEntryChange({ entry: 'option-enter', model: args.model, items: args.items, target });
}

export function toNavigationIntent(
  event: React.KeyboardEvent<HTMLElement>,
  input?: t.KeyValue.Cursor.Navigation,
): NavigationIntent | undefined {
  const mode = navigationMode(input);
  if (!mode) return undefined;
  if (event.defaultPrevented) return undefined;
  if (event.target !== event.currentTarget && !canYieldArrow(event)) return undefined;

  const match = commandFromEvent(event);
  if (!match) return undefined;
  return { navigation: mode, key: match.key, command: match.command };
}

export function toNavigationChange(args: {
  readonly model: t.KeyValue.Cursor.Model;
  readonly items: t.KeyValue.Item[];
  readonly intent: NavigationIntent;
  /** Local starting row, or undefined for entry even when the host remembers another table. */
  readonly origin: t.KeyValue.Cursor.Target | undefined;
}): t.KeyValue.Cursor.NavigationChange | undefined {
  const { model: previous, origin, intent } = args;
  const same = origin === previous.current || Cursor.eql(previous.current, origin);
  const from = same ? previous : { current: origin };
  const next = Cursor.cmd(from, args.items, intent.command);
  if (from === next || Cursor.eql(from.current, next.current)) return undefined;
  return {
    reason: 'cursor:navigation',
    navigation: intent.navigation,
    key: intent.key,
    previous,
    next,
    command: from === previous
      ? intent.command
      : { name: 'cursor:set', payload: { target: next.current } },
  };
}

function isOptionClick(event: EntryEvent) {
  return isOptionOnly(Keyboard.modifiers(event));
}

function isPlainPrimaryClick(event: EntryEvent) {
  if (event.defaultPrevented) return false;
  if (event.button !== 0) return false;
  return !Keyboard.Is.modified(Keyboard.modifiers(event));
}

function ownsRowClick(event: EntryEvent) {
  const target = toRowGestureTarget(event);
  return target?.closest(`[${DataAttr.boundary}]`) === event.currentTarget;
}

export function isOptionOnly(modifiers: t.Keyboard.Modifier.Flags) {
  return modifiers.alt && !modifiers.ctrl && !modifiers.meta && !modifiers.shift;
}

function isCommandOnly(modifiers: t.Keyboard.Modifier.Flags) {
  if (!Keyboard.Is.command(modifiers)) return false;
  if (modifiers.alt || modifiers.shift) return false;
  if (modifiers.ctrl && modifiers.meta) return false;
  return true;
}

function commandFromEvent(
  event: NavigationEvent,
): Pick<NavigationIntent, 'key' | 'command'> | undefined {
  const key = event.key;
  const modifiers = Keyboard.modifiers(event);
  if (Keyboard.Is.modified(modifiers)) {
    if (!isCommandOnly(modifiers)) return;
    if (key === 'ArrowUp') return { key, command: { name: 'cursor:first', payload: {} } };
    if (key === 'ArrowDown') return { key, command: { name: 'cursor:last', payload: {} } };
    return;
  }
  if (key === 'End') return { key, command: { name: 'cursor:last', payload: {} } };
  if (key === 'Home') return { key, command: { name: 'cursor:first', payload: {} } };
  if (key === 'ArrowDown') return { key, command: { name: 'cursor:next', payload: {} } };
  if (key === 'ArrowUp') return { key, command: { name: 'cursor:previous', payload: {} } };
  if (key === 'PageDown') return { key, command: { name: 'cursor:next-block', payload: {} } };
  if (key === 'PageUp') return { key, command: { name: 'cursor:previous-block', payload: {} } };
  if (key === 'Enter') return { key, command: { name: 'cursor:enter', payload: {} } };
  if (key === 'Escape') return { key, command: { name: 'cursor:exit', payload: {} } };
  return undefined;
}
