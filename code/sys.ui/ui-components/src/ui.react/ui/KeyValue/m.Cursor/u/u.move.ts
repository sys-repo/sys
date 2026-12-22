import { Obj, type t } from '../../common.ts';
import { blockTarget } from './u.block.ts';
import { eql, isRowTarget, itemsAtScope, toScope } from './u.resolve.ts';

export function move(
  model: t.KeyValue.Cursor.Model,
  items: readonly t.KeyValue.Item[],
  delta: 1 | -1,
) {
  const current = model.current;
  if (current && !isRowTarget(current)) return model;
  const scopePath = current ? Obj.Path.slice(current.path, 0, -1) : [];
  const scope = toScope(items, scopePath);
  if (scope.items.length === 0) return model;

  if (!current) {
    const next = scope.items[delta > 0 ? 0 : scope.items.length - 1];
    return { ...model, current: next.target };
  }

  const index = scope.items.findIndex((item) => eql(item.target, current));
  if (index < 0) return { ...model, current: scope.items[0].target };

  const next = scope.items[index + delta];
  return next ? { ...model, current: next.target } : model;
}

export function moveEdge(
  model: t.KeyValue.Cursor.Model,
  items: readonly t.KeyValue.Item[],
  edge: 'first' | 'last',
) {
  const current = model.current;
  if (current && !isRowTarget(current)) return model;
  const scopePath = current ? Obj.Path.slice(current.path, 0, -1) : [];
  const scope = toScope(items, scopePath);
  const next = scope.items[edge === 'first' ? 0 : scope.items.length - 1];
  if (!next || eql(next.target, current)) return model;
  return { ...model, current: next.target };
}

export function moveBlock(
  model: t.KeyValue.Cursor.Model,
  items: readonly t.KeyValue.Item[],
  delta: 1 | -1,
) {
  const current = model.current;
  if (!current || !isRowTarget(current)) return model;

  const scopePath = Obj.Path.slice(current.path, 0, -1);
  const scope = toScope(items, scopePath);
  const currentItem = scope.items.find((item) => eql(item.target, current));
  if (!currentItem) return model;

  const next = blockTarget({
    items: itemsAtScope(items, scopePath),
    cursorItems: scope.items,
    current: currentItem,
    direction: delta,
  });
  if (!next || eql(next.target, current)) return model;
  return { ...model, current: next.target };
}
