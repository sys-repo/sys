import React from 'react';
import { type t } from '../common.ts';
import { isRow } from '../u/mod.ts';
import { Hr } from '../ui/ui.Hr.tsx';
import { Row } from '../ui.row/mod.ts';
import { Spacer } from '../ui/ui.Spacer.tsx';
import { Title } from '../ui/ui.Title.tsx';
import { type RenderContext, toItemContext } from './u.context.ts';
import { type CursorBoundary, toRowCursorRender } from './u.cursor.ts';

export function renderLeaf(
  item: Exclude<t.KeyValue.Item, t.KeyValue.Item.Group>,
  context: RenderContext,
  cursor?: CursorBoundary,
) {
  const itemProps: t.KeyValue.ItemProps = { ...toItemContext(context), item };

  if (isRow(item)) {
    const rowProps: t.KeyValue.ItemProps = { ...itemProps, mono: item.mono ?? context.mono };
    return <Row {...rowProps} cursor={toRowCursorRender(cursor, context)} />;
  }
  if (item.kind === 'title') return <Title {...itemProps} />;
  if (item.kind === 'hr') return <Hr {...itemProps} />;
  if (item.kind === 'spacer') return <Spacer {...itemProps} />;
  return null;
}
