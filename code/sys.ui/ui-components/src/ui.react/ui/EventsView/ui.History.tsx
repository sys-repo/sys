import { useState } from 'react';
import { KeyValue } from '../KeyValue/mod.ts';
import { css, Is, Num, type t } from './common.ts';
import { newest } from './u.ts';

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
      opacity: 0.65,
    }),
    label: css({
      display: 'block',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
      fontSize: mono ? 'calc(1em - 1px)' : undefined,
    }),
  };
  const rows: t.KeyValue.Item.Row[] = newest(items, shown).map((event, i) => {
    const ordinal = items.length - i;
    const label = renderItem ? renderItem(event) : event.kind;
    return {
      id: getOccurrenceKey ? getOccurrenceKey(event) : `position:${ordinal}`,
      k: <span className={styles.ordinal.class}>{Num.toString(ordinal)}</span>,
      v: Is.string(label) || Is.number(label)
        ? <HistoryLabel key={String(label)} text={String(label)} className={styles.label.class} />
        : label,
    };
  });
  return <Browse {...{ rows, snapshot, mono, debug, theme }} />;
}

/** Give clipped text a native hover hint without measuring idle rows. */
function HistoryLabel({ text, className }: { readonly text: string; readonly className: string }) {
  return (
    <span
      className={className}
      onPointerEnter={({ currentTarget: el, pointerType }) => {
        if (pointerType !== 'touch' && el.scrollWidth > el.clientWidth) el.title = text;
        else el.removeAttribute('title');
      }}
      onPointerLeave={({ currentTarget: el }) => el.removeAttribute('title')}
    >
      {text}
    </span>
  );
}

type Snapshot = readonly t.EventWithKind[];
type Selection = {
  readonly current: t.KeyValue.Cursor.Target;
  readonly snapshot?: Snapshot;
};
type BrowseProps = Pick<t.EventsView.Props, 'mono' | 'debug' | 'theme'> & {
  readonly rows: t.KeyValue.Item.Row[];
  readonly snapshot?: Snapshot;
};

/** Cursor changes rerender the table without re-projecting the supplied events. */
function Browse({ rows, snapshot, mono, debug, theme }: BrowseProps) {
  const [selection, setSelection] = useState<Selection>();
  const current = selection?.snapshot === snapshot ? selection?.current : undefined;
  const valid = current &&
    KeyValue.Cursor.scope(rows).items.some(({ id }) => id === current.path[0]);
  if (selection && !valid) setSelection(undefined);

  return (
    <KeyValue.UI
      items={rows}
      layout={{ kind: 'table', keyAlign: 'right', columnGap: 8 }}
      keySelectable={false}
      cursor={{
        model: { current: valid ? current : undefined },
        onChange: ({ next }) => {
          setSelection(next.current ? { current: next.current, snapshot } : undefined);
        },
      }}
      {...{ mono, debug, theme }}
    />
  );
}
