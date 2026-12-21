import { Obj, type t } from '../../common.ts';
import { findItem, isCellTarget, target, toScope } from '../u/u.resolve.ts';

export function setTarget(
  model: t.KeyValue.Cursor.Model,
  items: readonly t.KeyValue.Item[],
  nextTarget?: t.KeyValue.Cursor.Target,
) {
  if (!nextTarget) return {};
  const current = findItem(items, nextTarget)?.target;
  return current ? { ...model, current } : model;
}

/** Pointer and keyboard entry emit the same resolved, path-only command. */
export function toEntryChange(args: {
  readonly entry: t.KeyValue.Cursor.EntryInput;
  readonly model: t.KeyValue.Cursor.Model;
  readonly items: readonly t.KeyValue.Item[];
  readonly target: t.KeyValue.Cursor.Target;
}): t.KeyValue.Cursor.EntryChange | undefined {
  const { entry, model: previous, items } = args;
  const next = setTarget(previous, items, args.target);
  if (next === previous || !next.current) return undefined;
  const nextTarget = target(next.current.path);
  return {
    reason: 'cursor:entry',
    entry,
    previous,
    next,
    target: nextTarget,
    command: { name: 'cursor:set', payload: { target: nextTarget } },
  };
}

export function enterTarget(model: t.KeyValue.Cursor.Model, items: readonly t.KeyValue.Item[]) {
  const current = model.current;
  if (!current) return model;

  const item = findItem(items, current);
  if (!item?.enterable) return model;

  const scope = toScope(items, current.path);
  const next = scope.items[0];
  return next ? { ...model, current: next.target } : model;
}

export function exitTarget(model: t.KeyValue.Cursor.Model) {
  const current = model.current;
  if (!current) return model;
  if (isCellTarget(current) || current.path.length <= 1) return {};

  const parent = Obj.Path.slice(current.path, 0, -1);
  return { ...model, current: target(parent) };
}
