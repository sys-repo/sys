import { D, Is, Num, type t } from '../common.ts';
import { isRow, toSpacingTuple } from '../u/mod.ts';

type Edge = t.KeyValue.Item.DividerEdge;
export type DividerInk = {
  readonly opacity: t.Percent;
  readonly x: readonly [left: number, right: number];
  readonly dash?: readonly [ink: number, gap: number];
};
export type DividerSlot = {
  readonly marginTop?: number;
  readonly paddingBlock?: number;
  readonly ink?: Readonly<Partial<Record<Edge, DividerInk>>>;
};
type DividerScope = {
  readonly splitGap: boolean;
  readonly slots: readonly DividerSlot[];
};
type Divider = DividerInk & { readonly edge: Edge };

export function toLayoutRowGap(layout: t.KeyValue.Layout): t.Pixels {
  return layout.rowGap ?? D.layout.spaced.rowGap;
}

/** Only direct rows can spend a fixed sibling gutter inside their shells. */
export function splitsRowGap(items: readonly t.KeyValue.Item[], rowGap: t.Pixels | null) {
  return items.length > 1 && Num.positiveOr(rowGap, 0) > 0 && items.some(isRow);
}

/** Spend each sibling gutter once, independently of divider ink. */
export function toDividerScope(
  items: readonly t.KeyValue.Item[],
  rowGap: t.Pixels | null,
): DividerScope | undefined {
  const splitGap = splitsRowGap(items, rowGap);
  const rows = items.map(isRow);
  if (!splitGap && !rows.includes(true)) return;

  // A native CSS gap stays on the grid; no part of it can be moved into row padding.
  const gutter = Num.positiveOr(rowGap, 0);
  const inset = gutter / 2;
  const marks = items.map(toDivider);
  const seams = marks.map((upper, index) => {
    if (rowGap === null || !rows[index] || !rows[index + 1]) return;
    const lower = marks[index + 1];
    return upper?.edge === 'bottom' ? upper : lower?.edge === 'top' ? lower : undefined;
  });

  return {
    splitGap,
    slots: marks.map((mark, index) => {
      const paddingBlock = rows[index] ? inset : 0;
      const before = rows[index - 1] ? inset : 0;
      // Only space not already inside either item stays outside the shells.
      const outside = splitGap && index > 0 ? gutter - before - paddingBlock : 0;
      const above = seams[index - 1];
      const top = mark?.edge === 'top' && !above ? mark : undefined;
      // Draw a shared stroke at one coordinate even when the declaration changes hands.
      const bottom = seams[index] ?? (mark?.edge === 'bottom' ? mark : undefined);
      return {
        marginTop: outside || undefined,
        paddingBlock: paddingBlock || undefined,
        ink: top || bottom ? { top, bottom } : undefined,
      };
    }),
  };
}

function toDivider(item: t.KeyValue.Item): Divider | undefined {
  if (!isRow(item) || item.divider === undefined) return;
  const { edge, opacity, dash } = Is.string(item.divider) ? { edge: item.divider } : item.divider;
  const [left, right] = toSpacingTuple(item.x);
  const ink = dash && Num.positiveOr(dash[0], 0);
  const gap = dash && Num.positiveOr(dash[1], 0);
  return {
    edge,
    opacity: Num.Percent.normalize(opacity ?? D.divider.opacity),
    x: [left ?? 0, right ?? 0],
    dash: ink && gap && Num.Is.finite(ink + gap) ? [ink, gap] : undefined,
  };
}
