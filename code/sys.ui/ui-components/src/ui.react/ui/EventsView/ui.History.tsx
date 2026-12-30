import { KeyValue } from '../KeyValue/mod.ts';
import { css, Is, Num, type t } from './common.ts';
import { newest } from './u.ts';
import { Browse } from './ui.History.Browse.tsx';
import { ContinuationMarker } from './ui.History.Continuation.tsx';

type Props<E extends t.EventWithKind> =
  & t.ItemsProps<E>
  & Pick<t.EventsView.Props<E>, 'getOccurrenceKey' | 'mono' | 'debug' | 'theme'>
  & {
    readonly shown: number;
    readonly revision: number;
    readonly onCopy?: t.EventsView.OnCopy<E>;
  };

/** Project the visible tail without tying the cursor to a displayed ordinal. */
export function History<E extends t.EventWithKind>(props: Props<E>) {
  const { items, getOccurrenceKey, renderItem, shown, mono, debug, theme, onCopy } = props;
  const inset: t.KeyValue.Item.Spacing = [13, 0];
  const divider: t.KeyValue.Item.Divider = { edge: 'bottom', opacity: 0.12, dash: [3, 3] };
  const ordinalStyle = css({
    whiteSpace: 'nowrap',
    fontVariantNumeric: 'tabular-nums',
    opacity: 0.5,
  });

  const visible = newest(items, shown);
  const last = visible.length - 1;
  const rows = visible.map((event, index): t.KeyValue.Item.Row => {
    const ordinal = items.length - index;
    const number = Num.toString(ordinal);
    const label = renderItem ? renderItem(event) : event.kind;
    const id = getOccurrenceKey
      ? toOccurrenceId(getOccurrenceKey(event))
      : `position:${props.revision}:${ordinal}`;
    const copy = onCopy && {
      label: `Copy event #${number}`,
      write: () => onCopy({ scope: 'event', event }),
    };
    return {
      id,
      copy,
      k: <span className={ordinalStyle.class}>{number}</span>,
      v: label,
      x: inset,
      divider: index < last ? divider : undefined,
    };
  });

  // Offer individual Copy only where the keyboard cursor can reach it.
  if (onCopy && getOccurrenceKey) {
    const eligible = new Set(KeyValue.Cursor.scope(rows).items.map(({ id }) => id));
    rows.forEach((row, index) => {
      if (!row.id || !eligible.has(row.id)) rows[index] = { ...row, copy: undefined };
    });
  }

  const omitted = items.length - shown;
  if (shown > 0 && omitted > 0) {
    const k = <ContinuationMarker {...{ omitted, ordinalStyle }} />;
    rows.push({ k, x: inset });
  }

  return <Browse {...{ rows, mono, debug, theme }} />;
}

/** Prefix host keys so they cannot collide with generated position IDs. */
function toOccurrenceId(key: string) {
  if (!Is.string(key) || Is.blank(key)) return;
  return `event:${key}`;
}
