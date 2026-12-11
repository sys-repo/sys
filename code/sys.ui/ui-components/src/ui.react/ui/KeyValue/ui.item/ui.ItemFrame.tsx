import React from 'react';
import { type t } from '../common.ts';
import type { ProjectionAnimationModel } from '../u/mod.ts';
import { ItemShell, ProjectionItemShell } from './ui.ItemShell.tsx';
import { type RenderContext } from './u.context.ts';
import { type CursorBoundary } from './u.cursor.ts';
import { type DividerSlot } from './u.dividers.ts';

type P = {
  readonly item: t.KeyValue.Item;
  readonly context: RenderContext;
  readonly cursor?: CursorBoundary;
  readonly divider?: DividerSlot;
  readonly projection?: ProjectionAnimationModel;
  readonly children?: t.ReactNode;
};

export const ItemFrame: React.FC<P> = (props) => {
  const { item, context, cursor, divider, projection, children } = props;
  const shell = {
    item,
    cursor,
    divider,
    children,
    layout: context.layout,
    currentFill: context.cursorCurrentFill,
    arrival: context.cursorArrival,
    fg: context.fg,
  };
  return projection
    ? <ProjectionItemShell {...shell} projection={projection} />
    : <ItemShell {...shell} />;
};
