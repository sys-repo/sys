import { DataAttr, Is, type t } from '../common.ts';
import { isCursorRootFocused } from '../../KeyValue/m.Cursor/u/u.affordance.ts';
import { isCellTarget, target as toTarget } from '../../KeyValue/m.Cursor/u/u.resolve.ts';
import { toToggleArgs } from './u.interaction.ts';
import { SwitchesIs } from './u.is.ts';

type ResolveResult = {
  readonly item: t.KeyValueSwitches.Row;
  readonly index: number;
  readonly target: t.KeyValue.Cursor.Target;
};

export function toggleCursorSpace(args: {
  readonly event: t.ReactKeyboardEvent<HTMLElement>;
  readonly items?: readonly t.KeyValueSwitches.Item[];
  readonly enabled?: boolean;
  readonly cursor?: t.KeyValue.Cursor.Props;
}): boolean {
  const { event, cursor } = args;
  if (event.defaultPrevented || event.nativeEvent.isComposing) return false;
  if (!isSpace(event)) return false;
  if (isModified(event)) return false;
  if (!isFromCursorRoot(event)) return false;
  if (cursor?.enabled === false) return false;

  const current = cursor?.model?.current;
  if (!current) return false;

  const match = resolveCursorTarget(args.items ?? [], current);
  if (!match) return false;
  if (event.repeat) return true; // Keep Space owned without issuing another toggle.

  const toggle = toToggleArgs({
    item: match.item,
    index: match.index,
    enabled: args.enabled,
    target: match.target,
    source: { kind: 'cursor-keyboard', event },
  });
  if (toggle) match.item.onToggle?.(toggle);
  return true;
}

export function resolveCursorTarget(
  items: readonly t.KeyValueSwitches.Item[],
  target: t.KeyValue.Cursor.Target,
): ResolveResult | undefined {
  if (isCellTarget(target)) return undefined;
  if (target.path.length === 0) return undefined;

  const row = resolveRow(items, target.path);
  if (!row) return undefined;
  return { ...row, target: toTarget(target.path) };
}

function resolveRow(
  items: readonly t.KeyValueSwitches.Item[],
  path: t.ObjectPath,
): Pick<ResolveResult, 'item' | 'index'> | undefined {
  const [head, ...tail] = path;
  if (!isStableId(head)) return undefined;
  if (duplicateIds(items).has(head)) return undefined;

  const index = items.findIndex((item) => item.id === head);
  if (index < 0) return undefined;

  const item = items[index];
  if (!item || SwitchesIs.hr(item)) return undefined;
  if (SwitchesIs.group(item)) return tail.length ? resolveRow(item.items, tail) : undefined;
  return tail.length ? undefined : { item, index };
}

function isSpace(event: t.ReactKeyboardEvent<HTMLElement>) {
  return event.key === ' ' || event.key === 'Spacebar';
}

function isModified(event: t.ReactKeyboardEvent<HTMLElement>) {
  return event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
}

function isFromCursorRoot(event: t.ReactKeyboardEvent<HTMLElement>) {
  // The wrapper owns only its direct KeyValue, never another root inside a label.
  const root = event.currentTarget.firstElementChild;
  if (!root || root !== event.target) return false;
  return root.getAttribute(DataAttr.root) === 'true' && isCursorRootFocused(root);
}

function duplicateIds(items: readonly t.KeyValueSwitches.Item[]): ReadonlySet<string> {
  const seen = new Set<string>();
  const duplicates = new Set<string>();

  items.forEach((item) => {
    const id = item.id;
    if (!isStableId(id)) return;
    if (seen.has(id)) duplicates.add(id);
    else seen.add(id);
  });

  return duplicates;
}

function isStableId(id: unknown): id is string {
  return Is.string(id) && !Is.blank(id);
}
