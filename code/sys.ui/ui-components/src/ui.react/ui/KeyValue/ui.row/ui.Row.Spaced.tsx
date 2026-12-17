import type React from 'react';
import { Color, css, D, type t } from '../common.ts';
import { toFont, toRowOpacity, toSpacing } from '../u/mod.ts';
import { Cell } from '../ui/ui.Cell.tsx';
import { type CursorRender, toCellCursor } from './u.cursor.ts';

type P = Omit<t.KeyValue.ItemProps, 'layout' | 'item'> & {
  layout: t.KeyValue.Layout.Spaced;
  item: t.KeyValue.Item.Row;
  cursor?: CursorRender;
};

export const RowSpaced: React.FC<P> = (props) => {
  const { debug = false, item, mono, truncate, layout } = props;
  const opacity = toRowOpacity(item.opacity, { k: D.keyOpacity, v: 1 });
  const cursorPart = props.cursor?.part;

  /**
   * Render:
   */
  const theme = Color.theme(props.theme);
  const keyTrack = truncate ? 'fit-content(24ch)' : 'auto';
  const valueTrack = truncate ? '1fr' : 'minmax(16ch, 1fr)';
  const spacing = toSpacing(item.x, item.y);
  const { fontFamily } = toFont({ mono });
  const styles = {
    base: css({
      Margin: spacing.edges,
      display: 'grid',
      gridTemplateColumns: `${keyTrack} ${valueTrack}`,
      columnGap: layout.columnGap ?? 12,
      alignItems: layout.align ?? D.layout.spaced.align,
      backgroundColor: Color.ruby(debug),
      color: theme.fg,
      fontFamily,
    }),
    // Stretch can leave WebKit measuring a mounted key at its old font size.
    // Let the key size to its text, bounded by the track for long labels.
    key: css({ gridArea: '1 / 1', justifySelf: 'start', maxWidth: '100%' }),
    val: css({ gridArea: '1 / 2', textAlign: truncate ? 'right' : 'left' }),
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
    <div className={css(styles.base, props.style).class}>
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
      <Cell
        {...cell}
        role='val'
        style={styles.val}
        userSelect={item.userSelect}
        opacity={opacity.v}
        cursor={toCellCursor(cursorPart, 'value')}
      >
        {item.v}
      </Cell>
    </div>
  );
};
