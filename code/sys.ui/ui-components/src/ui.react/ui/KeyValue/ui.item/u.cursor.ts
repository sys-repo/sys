import type React from 'react';
import type { t } from '../common.ts';
import { Cursor } from '../m.Cursor/mod.ts';
import { hasNativeSelection } from '../m.Cursor/u/u.dom.ts';
import { entryMode, shouldEnter, shouldRetarget, toEntryChange } from '../m.Cursor/u/u.event.ts';
import { focusCursorRoot } from '../m.Cursor/u/u.navigation.ts';
import { type Boundary as CursorBoundary, toBoundary } from '../m.Cursor/u/u.render.ts';
import { toCursorItem } from '../m.Cursor/u/u.resolve.ts';
import type { RenderContext } from './u.context.ts';

export type { CursorBoundary };

export function toCursorBoundary(
  item: t.KeyValue.Item,
  context: RenderContext,
  scopePath: t.ObjectPath | undefined,
  duplicateIds: ReadonlySet<string>,
): CursorBoundary | undefined {
  const cursor = context.cursor;
  if (!cursor || cursor.enabled === false) return undefined;
  if (!scopePath) return {};

  const cursorItem = toCursorItem(item, scopePath, duplicateIds);
  const boundary = toBoundary(cursorItem, cursor.model);
  const mode = entryMode(cursor.entry);
  const onChange = cursor.onChange;
  if (!cursorItem || !mode || !onChange) return boundary;

  const onClick: React.MouseEventHandler<HTMLElement> = (event) => {
    const model = cursor.model ?? {};
    const entry: t.KeyValue.Cursor.EntryInput | undefined = shouldEnter(event, cursor.entry)
      ? mode
      : shouldRetarget(event, model)
      ? 'click'
      : undefined;
    if (!entry || hasNativeSelection(event.currentTarget, 'item')) return;
    if (Cursor.eql(model.current, cursorItem.target)) {
      focusCursorRoot({ current: event.currentTarget, cursor });
      return;
    }

    const change = toEntryChange({
      entry,
      model,
      items: context.rootItems,
      target: cursorItem.target,
    });
    if (change) {
      focusCursorRoot({ current: event.currentTarget, cursor });
      onChange(change);
    }
  };

  return { ...boundary, onClick };
}

export function toRowCursorRender(boundary: CursorBoundary | undefined, context: RenderContext) {
  const current = boundary?.currentPart;
  return current ? { part: { current, fill: context.cursorPartFill } } : undefined;
}
