import type React from 'react';
import { Color, css, D, type t } from '../common.ts';
import { toFont, toRowOpacity, toSpacing } from '../u/mod.ts';
import { Cell } from '../ui/ui.Cell.tsx';
import { type CursorRender, toCellCursor } from './u.cursor.ts';
import { RowValue } from './ui.Row.Value.tsx';

type P = Omit<t.KeyValue.ItemProps, 'layout' | 'item'> & {
  layout: t.KeyValue.Layout.Table;
  item: t.KeyValue.Item.Row;
  cursor?: CursorRender;
};

export const RowTable: React.FC<P> = (props) => {
  const { debug = false, item, mono, truncate, layout } = props;
  const opacity = toRowOpacity(item.opacity, { k: D.keyOpacity, v: 1 });
  const cursorPart = props.cursor?.part;

  /**
   * Render:
   */
  const theme = Color.theme(props.theme);
  const spacing = toSpacing(item.x, item.y);
  const [mxL, mxR] = spacing.x;
  const [myT, myB] = spacing.y;
  const { fontFamily } = toFont({ mono });

  const styles = {
    base: css({
      Margin: spacing.edges,
      display: 'contents',
      color: theme.fg,
      fontFamily,
    }),
    key: css({
      gridArea: '1 / 1',
      textAlign: layout.keyAlign ?? D.layout.table.keyAlign,
      minWidth: 0,
      maxWidth: layout.keyMax,
      alignSelf: layout.align ?? 'baseline',
      Margin: [myT, 0, myB, mxL],
    }),
    val: css({
      gridArea: '1 / 2',
      textAlign: 'left',
      minWidth: 0,
      alignSelf: layout.align ?? D.layout.table.align,
      Margin: [myT, mxR, myB, 0],
    }),
    slot: css({ Margin: [myT, mxR, myB, 0] }),
  };

  const cell = {
    layout,
    theme: theme.name,
    debug,
    mono,
    enabled: props.enabled,
    disabledOpacity: props.disabledOpacity,
    truncate,
    size: props.size,
    href: item.href,
  };

  return (
    <div className={styles.base.class}>
      <Cell
        {...cell}
        role='key'
        selectable={props.keySelectable}
        style={styles.key}
        opacity={opacity.k}
        cursor={toCellCursor(cursorPart, 'key')}
      >
        {item.k}
      </Cell>
      <RowValue
        {...cell}
        copy={item.copy}
        style={styles.val}
        slotStyle={styles.slot}
        userSelect={item.userSelect}
        opacity={opacity.v}
        cursor={toCellCursor(cursorPart, 'value')}
      >
        {item.v}
      </RowValue>
    </div>
  );
};
