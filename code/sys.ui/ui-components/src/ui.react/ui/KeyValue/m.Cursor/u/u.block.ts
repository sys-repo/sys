import type { t } from '../../common.ts';
import { toDuplicateIds, uniqueIdOf } from '../../u/u.identity.ts';
import { eql } from './u.resolve.ts';

export type Direction = 1 | -1;
export type Block = {
  readonly index: number;
  readonly start: number;
  readonly end: number;
  readonly targets: readonly t.KeyValue.Cursor.Item[];
};
export type TargetArgs = {
  readonly items: readonly t.KeyValue.Item[];
  readonly cursorItems: readonly t.KeyValue.Cursor.Item[];
  readonly current: t.KeyValue.Cursor.Item;
  readonly direction: Direction;
};

/** A page key needs two reachable blocks. Command replay can still move inside one. */
export function hasPageBlocks(items: readonly t.KeyValue.Item[]) {
  if (!items.some(isDelimiter)) return false;
  const duplicates = toDuplicateIds(items);
  let block = 0;
  let first: number | undefined;
  for (const item of items) {
    if (isDelimiter(item)) {
      block++;
      continue;
    }
    if (!uniqueIdOf(item, duplicates)) continue;
    first ??= block;
    if (block !== first) return true;
  }
  return false;
}

/** Resolve the next cursor target at hr-delimited block granularity. */
export function blockTarget(args: TargetArgs): t.KeyValue.Cursor.Item | undefined {
  const current = args.cursorItems.find((item) => eql(item.target, args.current.target));
  if (!current) return undefined;

  const currentIndex = args.items.findIndex((item) => item === current.item);
  if (currentIndex < 0) return undefined;

  const blocks = toBlocks(args.items, args.cursorItems);
  const currentBlock = isDelimiter(current.item)
    ? undefined
    : blocks.find((block) => block.start <= currentIndex && currentIndex <= block.end);

  if (currentBlock) {
    const edge = blockEdgeTarget(currentBlock, current, args.direction);
    if (edge) return edge;
  }

  return neighboringBlockEdge(blocks, currentIndex, currentBlock, args.direction);
}

/** Resolve direct-sibling hr-delimited blocks for cursor-addressable items. */
export function toBlocks(
  items: readonly t.KeyValue.Item[],
  cursorItems: readonly t.KeyValue.Cursor.Item[],
): readonly Block[] {
  const byItem = new Map(cursorItems.map((entry) => [entry.item, entry]));
  const blocks: Block[] = [];
  let targets: t.KeyValue.Cursor.Item[] = [];
  let start = 0;
  items.forEach((item, index) => {
    if (isDelimiter(item)) {
      blocks.push({ index: blocks.length, start, end: index - 1, targets });
      start = index + 1;
      targets = [];
      return;
    }
    const target = byItem.get(item);
    if (target) targets.push(target);
  });
  blocks.push({ index: blocks.length, start, end: items.length - 1, targets });
  return blocks;
}

/** Whether a KeyValue item structurally delimits cursor blocks. */
export function isDelimiter(item: t.KeyValue.Item) {
  return item.kind === 'hr';
}

function blockEdgeTarget(
  block: Block,
  current: t.KeyValue.Cursor.Item,
  direction: Direction,
): t.KeyValue.Cursor.Item | undefined {
  const targets = block.targets;
  const currentIndex = targets.findIndex((item) => eql(item.target, current.target));
  if (currentIndex < 0) return undefined;

  if (direction > 0 && currentIndex < targets.length - 1) return targets[targets.length - 1];
  if (direction < 0 && currentIndex > 0) return targets[0];
  return undefined;
}

function neighboringBlockEdge(
  blocks: readonly Block[],
  currentIndex: number,
  currentBlock: Block | undefined,
  direction: Direction,
): t.KeyValue.Cursor.Item | undefined {
  const hasCurrentBlock = !!currentBlock;
  const isAfterCurrent = (block: Block) =>
    hasCurrentBlock ? block.index > currentBlock.index : block.start > currentIndex;
  const isBeforeCurrent = (block: Block) =>
    hasCurrentBlock ? block.index < currentBlock.index : block.end < currentIndex;
  const candidates = direction > 0
    ? blocks.filter(isAfterCurrent)
    : Array.from(blocks).reverse().filter(isBeforeCurrent);
  const block = candidates.find((block) => block.targets.length > 0);
  if (!block) return undefined;
  return direction > 0 ? block.targets[0] : block.targets[block.targets.length - 1];
}
