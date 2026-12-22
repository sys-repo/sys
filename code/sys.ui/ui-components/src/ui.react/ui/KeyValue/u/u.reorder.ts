import { Is, type t } from '../common.ts';

/**
 * Resolved direct-child reorder identity model.
 *
 * Reorder operates only on the item list supplied to this model. Recursive
 * `group.items` remain owned by the group and are not parent-level drag items.
 */
export type ReorderModel = {
  readonly ids: string[];
  readonly items: readonly t.KeyValue.Item[];
  readonly byId: ReadonlyMap<string, t.KeyValue.Item>;
};

/** Resolved result of one attempted direct-child reorder update. */
export type ReorderChangeDecision = {
  readonly ids: string[];
  readonly next: t.KeyValue.Item[];
  readonly changed: boolean;
};

/** Inputs for resolving one direct-child reorder update. */
export type ReorderChangeDecisionArgs = {
  readonly nextIds: readonly string[];
  readonly previousIds: readonly string[];
  readonly byId: ReadonlyMap<string, t.KeyValue.Item>;
};

/**
 * Resolve a safe controlled-reorder model for one direct `items` list, or
 * undefined when direct-child identity is invalid.
 */
export function toReorderModel(
  items: t.KeyValue.Item[],
  reorder?: t.KeyValue.Reorder,
): ReorderModel | undefined {
  const getItemId = reorder?.getItemId;
  const ids = items.map((item, index) => getItemId?.(item, index) ?? item.id);
  if (!ids.every(isId)) return undefined;

  const unique = new Set(ids);
  if (unique.size !== ids.length) return undefined;

  const byId = new Map<string, t.KeyValue.Item>();
  ids.forEach((id, index) => byId.set(id, items[index]));

  return { ids, items, byId };
}

/**
 * Convert reordered direct-child IDs back to caller-owned items, preserving
 * immutable array semantics and group item identity.
 */
export function toReorderedItems(
  ids: readonly string[],
  byId: ReadonlyMap<string, t.KeyValue.Item>,
): t.KeyValue.Item[] | undefined {
  if (ids.length !== byId.size) return undefined;
  if (new Set(ids).size !== ids.length) return undefined;

  const next: t.KeyValue.Item[] = [];
  for (const id of ids) {
    const item = byId.get(id);
    if (!item) return undefined;
    next.push(item);
  }
  return next;
}

/**
 * Resolve one attempted direct-child reorder update into a copied ID snapshot,
 * caller-owned items, and a local change/no-op decision.
 */
export function toReorderChange(
  args: ReorderChangeDecisionArgs,
): ReorderChangeDecision | undefined {
  const ids = [...args.nextIds];
  const next = toReorderedItems(ids, args.byId);
  if (!next) return undefined;

  return { ids, next, changed: !sameIds(ids, args.previousIds) };
}

/** Propose one adjacent move for an unambiguous direct-child reference, without wrapping. */
export function toAdjacentReorderChange(
  model: ReorderModel,
  item: t.KeyValue.Item,
  offset: -1 | 1,
): ReorderChangeDecision | undefined {
  const index = model.items.indexOf(item);
  if (index < 0 || index !== model.items.lastIndexOf(item)) return undefined;

  const nextIndex = index + offset;
  if (nextIndex < 0 || nextIndex >= model.ids.length) return undefined;

  const nextIds = [...model.ids];
  nextIds[index] = model.ids[nextIndex];
  nextIds[nextIndex] = model.ids[index];
  return toReorderChange({ nextIds, previousIds: model.ids, byId: model.byId });
}

/**
 * Check whether two reorder ID lists are identical.
 */
export function sameIds(a: readonly string[], b: readonly string[]) {
  if (a.length !== b.length) return false;
  return a.every((id, index) => id === b[index]);
}

function isId(id: string | undefined): id is string {
  return Is.string(id) && !Is.blank(id);
}
