import { css, Is, Num, type t } from './common.ts';
import { newest } from './u.ts';
import { Browse } from './ui.History.Browse.tsx';
import { ContinuationMarker } from './ui.History.Continuation.tsx';

type Props<E extends t.EventWithKind> =
  & t.ItemsProps<E>
  & Pick<t.EventsView.Props<E>, 'getOccurrenceKey' | 'mono' | 'debug' | 'theme'>
  & { readonly shown: number };

/** Project the visible tail without tying the cursor to a displayed ordinal. */
export function History<E extends t.EventWithKind>(props: Props<E>) {
  const { items, getOccurrenceKey, renderItem, shown, mono, debug, theme } = props;
  const snapshot = getOccurrenceKey ? undefined : items;

  /**
   * Render:
   */
  const styles = {
    ordinal: css({
      paddingInlineStart: '8px',
      whiteSpace: 'nowrap',
      fontVariantNumeric: 'tabular-nums',
      opacity: 0.5,
    }),
  };
  const eventRows = newest(items, shown).map((event, index): t.KeyValue.Item.Row => {
    const ordinal = items.length - index;
    const label = renderItem ? renderItem(event) : event.kind;
    return {
      id: getOccurrenceKey ? toOccurrenceId(getOccurrenceKey(event)) : `position:${ordinal}`,
      k: <span className={styles.ordinal.class}>{Num.toString(ordinal)}</span>,
      v: label,
    };
  });
  const omitted = items.length - shown;
  const rows = shown > 0 && omitted > 0
    ? [...eventRows, { k: <ContinuationMarker omitted={omitted} ordinalStyle={styles.ordinal} /> }]
    : eventRows;
  return <Browse {...{ rows, snapshot, mono, debug, theme }} />;
}

/** Keep occurrence IDs distinct from KeyValue's numeric fallback keys. */
function toOccurrenceId(key: string) {
  if (!Is.string(key) || Is.blank(key)) return;
  return `event:${key}`;
}
