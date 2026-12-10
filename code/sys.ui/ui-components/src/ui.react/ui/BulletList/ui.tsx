import type { KeyboardEvent } from 'react';
import { TextLabel } from '../Text.Label/mod.ts';
import { Bullet, Button, Color, css, D, Is, Keyboard, Num, type t } from './common.ts';
import { isEnabledAction, moveFocus } from './u.focus.ts';

/**
 * Render actions or controlled pressed choices in ordinary list and Tab order.
 */
export function BulletList<Id extends string = string>(props: t.BulletList.Props<Id>) {
  const { debug = false, selected, size = D.size } = props;
  const items = props.items ?? [];
  const columns = wrangle.columns(props.columns, items.length);

  /**
   * Render:
   */
  const theme = Color.theme(props.theme);
  const commandFill = Color.alpha(theme.fg, 0.16);
  const borderOpacity = props.bullet?.borderOpacity ?? D.bullet.borderOpacity;
  const styles = {
    base: css({
      backgroundColor: Color.ruby(debug),
      color: theme.fg,
      fontSize: D.fontSize[size],
      lineHeight: D.lineHeight,
      margin: 0,
      padding: 0,
      listStyle: 'none',
      display: 'grid',
      gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
      alignItems: 'start',
      columnGap: D.columnGap,
      rowGap: D.rowGap,
    }),
    cell: css({ minWidth: 0 }),
    row: css({
      display: 'grid',
      minWidth: 0,
      gridTemplateColumns: 'auto minmax(0, 1fr)',
      alignItems: 'start',
      gap: D.marker.labelGap[size],
    }),
    label: css({ minWidth: 0, whiteSpace: 'normal', overflowWrap: 'anywhere' }),
    bullet: css({ height: '1lh', display: 'grid', placeItems: 'center' }),
  };

  const cells = items.map((item, index) => {
    const isContent = item.kind === 'content';
    const key = isContent ? item.key : item.id;
    const body = isContent ? item.render() : renderAction(item);
    const onKeyDown = isEnabledAction(item)
      ? (e: KeyboardEvent<HTMLLIElement>) => moveFocus(e, items, columns, index)
      : undefined;
    return <li key={key} className={styles.cell.class} onKeyDown={onKeyDown}>{body}</li>;
  });
  return <ul role='list' className={css(styles.base, props.style).class}>{cells}</ul>;

  function renderAction(item: t.BulletList.Item.Action<Id>) {
    const { id, halo, label } = item;
    const pressed = Is.nil(selected) ? undefined : isSelected(selected, id);
    const fill = Is.nil(pressed) ? commandFill : pressed ? Color.BLUE : undefined;
    const marker = (
      <Bullet.UI
        theme={theme.name}
        style={{ width: D.marker.diameter, height: D.marker.diameter }}
        dot={{ fill, borderOpacity }}
        halo={halo && {
          mode: halo.mode,
          trackColor: halo.trackColor,
          layout: 'overlay',
          weight: 'thin',
          gap: 2,
        }}
      />
    );
    const content = Is.string(label) ? <TextLabel.UI value={label} /> : label ?? id;
    return (
      <Button
        block
        theme={theme.name}
        enabled={item.enabled ?? true}
        padding={props.itemPadding}
        aria-pressed={pressed}
        onClick={(e) => props.onActivate?.(toActivateEvent(id, Keyboard.modifiers(e)))}
      >
        <div className={styles.row.class}>
          <div aria-hidden='true' className={styles.bullet.class}>{marker}</div>
          <div className={styles.label.class}>{content}</div>
        </div>
      </Button>
    );
  }
}

/**
 * Helpers:
 */
const wrangle = {
  columns(value: number | undefined, count: number): number {
    const requested = Num.Is.finite(value) ? Math.floor(value) : D.columns;
    return Num.clamp(1, Math.max(1, count), requested);
  },
};

function isSelected(selected: t.BulletList.Selected, id: string): boolean {
  return Is.string(selected) ? selected === id : selected.includes(id);
}

function toActivateEvent<Id extends string>(
  id: Id,
  modifiers: t.Keyboard.Modifier.Flags,
): t.BulletList.Activate.Args<Id> {
  return {
    id,
    modifiers,
    is: {
      command: Keyboard.Is.command(modifiers),
      modified: Keyboard.Is.modified(modifiers),
    },
  };
}
