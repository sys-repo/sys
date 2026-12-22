import { Is, Obj, type t } from '../../common.ts';
import { isStableId, toDuplicateIds, uniqueIdOf } from '../../u/u.identity.ts';
import { isGroup } from '../../u/u.is.ts';

type Item = t.KeyValue.Item;
type CursorItem = t.KeyValue.Cursor.Item;

export function target(path: t.ObjectPath): t.KeyValue.Cursor.Target {
  return { path: Obj.Path.slice(path, 0) };
}

/** A saved cell or malformed path must never grant permission to act on a row. */
export function isRowTarget(target: t.KeyValue.Cursor.Target) {
  return Is.object(target) && !('part' in target) && Obj.Path.Is.path(target.path);
}

export function eql(
  a: t.KeyValue.Cursor.Target | undefined,
  b: t.KeyValue.Cursor.Target | undefined,
) {
  if (!a || !b) return false;
  return isRowTarget(a) && isRowTarget(b) && Obj.Path.eql(a.path, b.path);
}

export function toScope(items: readonly Item[], path: t.ObjectPath): t.KeyValue.Cursor.Scope {
  const scopeItems = itemsAtScope(items, path);
  return {
    path: Obj.Path.slice(path, 0),
    items: toCursorItems(scopeItems, path),
  };
}

export function findItem(
  items: readonly Item[],
  nextTarget: t.KeyValue.Cursor.Target,
): CursorItem | undefined {
  if (!isRowTarget(nextTarget)) return undefined;
  const scope = toScope(items, Obj.Path.slice(nextTarget.path, 0, -1));
  return scope.items.find((item) => eql(item.target, nextTarget));
}

function toCursorItems(items: readonly Item[], scopePath: t.ObjectPath): CursorItem[] {
  const duplicates = toDuplicateIds(items);
  return items
    .map((item) => toCursorItem(item, scopePath, duplicates))
    .filter((item): item is CursorItem => !Is.nil(item));
}

export function toCursorItem(
  item: Item,
  scopePath: t.ObjectPath,
  duplicateIds: ReadonlySet<string>,
): CursorItem | undefined {
  const id = uniqueIdOf(item, duplicateIds);
  if (!id) return undefined;

  const itemTarget = target(Obj.Path.joinAll(scopePath, [id]));
  const enterable = isGroup(item) && toCursorItems(item.items, itemTarget.path).length > 0;
  return { target: itemTarget, id, item, enterable };
}

export function itemsAtScope(items: readonly Item[], path: t.ObjectPath): readonly Item[] {
  if (path.length === 0) return items;

  const [head, ...tail] = path;
  if (!isStableId(head)) return [];
  if (toDuplicateIds(items).has(head)) return [];

  const item = items.find((candidate) => candidate.id === head);
  if (!item || !isGroup(item)) return [];
  return itemsAtScope(item.items, tail);
}
