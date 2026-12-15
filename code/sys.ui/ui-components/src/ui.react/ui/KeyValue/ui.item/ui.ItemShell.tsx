import type React from 'react';
import { css, D, DataAttr, Motion, type t } from '../common.ts';
import type { CursorArrivalCue } from '../m.Cursor/u/use.arrival.ts';
import type { Boundary as CursorBoundary } from '../m.Cursor/u/u.render.ts';
import { isRow, type ProjectionAnimationModel, toCssSize, toLayout } from '../u/mod.ts';
import { itemPaintProps } from './u.paint.tsx';
import { type DividerSlot, splitsRowGap, toLayoutRowGap } from './u.dividers.ts';

type Shell = {
  item: t.KeyValue.Item;
  layout?: t.KeyValue.Layout;
  cursor?: CursorBoundary;
  currentFill?: t.Color.Rgba;
  arrival?: CursorArrivalCue;
  divider?: DividerSlot;
  fg: t.Color.Theme['fg'];
};

type P = Shell & { children?: t.ReactNode };
type ProjectionP = P & { projection: ProjectionAnimationModel };

/** Apply the same boundary and paint to static, projection and reorder items. */
export function itemShellProps(p: Shell) {
  const { item, layout, divider, cursor, currentFill, arrival, fg } = p;
  const ink = divider?.ink;
  return {
    className: itemShellClass(item, layout, divider),
    ...itemPaintProps(cursor, currentFill, arrival, ink ? { ink, fg } : undefined),
    [DataAttr.boundary]: cursor ? 'true' : undefined,
    [DataAttr.cursorPath]: cursor?.encodedPath,
    [DataAttr.current]: cursor?.current ? 'true' : undefined,
    [DataAttr.currentPart]: cursor?.currentPart,
    [DataAttr.copyRow]: isRow(item) && item.copy ? '' : undefined,
    onClick: cursor?.onClick,
  };
}

export const ItemShell: React.FC<P> = (props) => (
  <div {...itemShellProps(props)}>{props.children}</div>
);

export const ProjectionItemShell: React.FC<ProjectionP> = (props) => (
  <Motion.div
    layout='position'
    transition={props.projection.transition}
    {...{ [DataAttr.projection]: 'direct-child' }}
    {...itemShellProps(props)}
  >
    {props.children}
  </Motion.div>
);

function itemShellClass(
  item: t.KeyValue.Item,
  layout?: t.KeyValue.Layout,
  divider?: DividerSlot,
) {
  const resolved = toLayout(layout);
  const kind = item.kind ?? 'row';
  const isRow = kind === 'row';
  const isGroup = item.kind === 'group';
  const isTable = resolved.kind === 'table';
  const usesSubgrid = isTable && (isRow || isGroup);
  const rowGap = toLayoutRowGap(resolved);
  const splitGap = isGroup && splitsRowGap(item.items, rowGap);

  /**
   * Table rows and groups use a column subgrid so cells keep participating in
   * the parent KeyValue table tracks while the item itself has a real DOM box.
   */
  return css({
    position: 'relative',
    boxSizing: 'border-box',
    minWidth: 0,
    display: usesSubgrid || isGroup ? 'grid' : 'flow-root',
    gridColumn: isTable ? '1 / -1' : undefined,
    gridTemplateColumns: usesSubgrid ? 'subgrid' : undefined,
    rowGap: isGroup ? (splitGap ? 0 : rowGap) : undefined,
    marginTop: divider?.marginTop,
    paddingBlock: toShellPadding(divider),
  }).class;
}

/** Reserve the stroke on its painting edge, in addition to the ordinary row inset. */
function toShellPadding(slot?: DividerSlot) {
  const inset = slot?.paddingBlock ?? 0;
  if (!slot?.ink) return inset ? toCssSize(inset) : undefined;
  const top = inset + (slot.ink.top ? D.divider.thickness : 0);
  const bottom = inset + (slot.ink.bottom ? D.divider.thickness : 0);
  return `${top}px ${bottom}px`;
}
