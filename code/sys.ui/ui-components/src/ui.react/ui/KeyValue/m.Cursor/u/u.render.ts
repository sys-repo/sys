import type React from 'react';
import { Obj, type t } from '../../common.ts';
import { Cursor } from '../mod.ts';

export type Boundary = {
  readonly item?: t.KeyValue.Cursor.Item;
  readonly encodedPath?: string;
  readonly current?: boolean;
  readonly currentPart?: t.KeyValue.Cursor.Part;
  readonly onClick?: React.MouseEventHandler<HTMLElement>;
};

export function toBoundary(
  cursorItem: t.KeyValue.Cursor.Item | undefined,
  model?: t.KeyValue.Cursor.Model,
): Boundary {
  const part = model?.current?.part;
  const pathCurrent = cursorItem
    ? Obj.Path.eql(model?.current?.path, cursorItem.target.path)
    : false;
  const currentPart = pathCurrent && part && cursorItem?.parts.includes(part) ? part : undefined;
  const current = cursorItem
    ? Cursor.eql(model?.current, cursorItem.target) || !!currentPart
    : undefined;
  return {
    item: cursorItem,
    encodedPath: cursorItem ? Obj.Path.encode(cursorItem.target.path) : undefined,
    current,
    currentPart,
  };
}
