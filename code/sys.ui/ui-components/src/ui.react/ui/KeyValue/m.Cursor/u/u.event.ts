import type React from 'react';
import { DataAttr, Dom, Keyboard, type t } from '../../common.ts';
import { Cursor } from '../mod.ts';
import { toEntryChange } from '../m/m.Cursor.u.ts';
import { toElement, toRowGestureTarget } from './u.dom.ts';
import { isCellTarget } from './u.resolve.ts';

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
  if (!current || isCellTarget(current)) return false;
  return isPlainPrimaryClick(event) && ownsRowClick(event);
}

export function toKeyboardEntryChange(args: {
  readonly event: NavigationEvent;
  readonly entry?: t.KeyValue.Cursor.Entry;
  readonly model: t.KeyValue.Cursor.Model;
  readonly items: t.KeyValue.Item[];
}): t.KeyValue.Cursor.EntryChange | undefined {
  if (args.entry === false) return undefined;
  if (args.event.defaultPrevented) return undefined;
  if (args.model.current) return undefined;
  if (isFromInteractiveDescendant(args.event)) return undefined;

  if (args.event.key !== 'Enter' || !isOptionOnly(Keyboard.modifiers(args.event))) return undefined;
  const target = Cursor.scope(args.items).items[0]?.target;
  if (!target) return undefined;
  return toEntryChange({ entry: 'option-enter', model: args.model, items: args.items, target });
}

export function toNavigationIntent(
  event: NavigationEvent,
  input?: t.KeyValue.Cursor.Navigation,
): NavigationIntent | undefined {
  const mode = navigationMode(input);
  if (!mode) return undefined;
  if (event.defaultPrevented) return undefined;
  if (isFromInteractiveDescendant(event)) return undefined;

  const match = commandFromEvent(event);
  if (!match) return undefined;
  return { navigation: mode, key: match.key, command: match.command };
}

export function toNavigationChange(args: {
  readonly model: t.KeyValue.Cursor.Model;
  readonly items: t.KeyValue.Item[];
  readonly intent: NavigationIntent;
}): t.KeyValue.Cursor.NavigationChange | undefined {
  const previous = args.model;
  const next = Cursor.cmd(previous, args.items, args.intent.command);
  if (previous === next || Cursor.eql(previous.current, next.current)) return undefined;
  return {
    reason: 'cursor:navigation',
    navigation: args.intent.navigation,
    key: args.intent.key,
    previous,
    next,
    command: args.intent.command,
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

function isOptionOnly(modifiers: t.Keyboard.Modifier.Flags) {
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
  const option = isOptionOnly(modifiers);
  const edge = isCommandOnly(modifiers);
  if (Keyboard.Is.modified(modifiers)) {
    if (key !== 'ArrowUp' && key !== 'ArrowDown') return undefined;
    if (!option && !edge) return undefined;
  }
  if (key === 'End') return { key, command: { name: 'cursor:last', payload: {} } };
  if (key === 'Home') return { key, command: { name: 'cursor:first', payload: {} } };
  if (key === 'ArrowDown') {
    return {
      key,
      command: {
        name: edge ? 'cursor:last' : option ? 'cursor:next-block' : 'cursor:next',
        payload: {},
      },
    };
  }
  if (key === 'ArrowUp') {
    return {
      key,
      command: {
        name: edge ? 'cursor:first' : option ? 'cursor:previous-block' : 'cursor:previous',
        payload: {},
      },
    };
  }
  if (key === 'Enter') return { key, command: { name: 'cursor:enter', payload: {} } };
  if (key === 'Escape') return { key, command: { name: 'cursor:exit', payload: {} } };
  return undefined;
}

function isFromInteractiveDescendant(event: NavigationEvent) {
  const target = toElement(event.target);
  const current = event.currentTarget;
  if (!target || target === current) return false;
  return Dom.Interactive.Is.within(target, current);
}
