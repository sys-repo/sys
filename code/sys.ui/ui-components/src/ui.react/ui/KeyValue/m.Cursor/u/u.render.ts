import type React from 'react';
import { Obj, type t } from '../../common.ts';
import { Cursor } from '../mod.ts';

export type Boundary = {
  readonly item?: t.KeyValue.Cursor.Item;
  readonly encodedPath?: string;
  readonly current?: boolean;
  readonly onClick?: React.MouseEventHandler<HTMLElement>;
};

export function toBoundary(
  cursorItem: t.KeyValue.Cursor.Item | undefined,
  model?: t.KeyValue.Cursor.Model,
): Boundary {
  if (!cursorItem) return {};
  return {
    item: cursorItem,
    encodedPath: Obj.Path.encode(cursorItem.target.path),
    current: Cursor.eql(model?.current, cursorItem.target),
  };
}
