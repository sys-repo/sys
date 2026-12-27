import { useState } from 'react';
import { KeyValue } from '../KeyValue/mod.ts';
import { css, Is, type t } from './common.ts';
import { copyWriter, shownCount } from './u.ts';
import { History } from './ui.History.tsx';
import { HistoryPanel } from './ui.History.Panel.tsx';
import { Summary } from './ui.Summary.tsx';
import { ValueContent, valueContentStyle } from './ui.Value.Content.tsx';
import { useDisclosure } from './use.Disclosure.ts';

export function EventsView<E extends t.EventWithKind>(props: t.EventsView.Props<E>) {
  const { items, mono, debug, theme, style, tail, getOccurrenceKey, renderItem } = props;
  const panel = useDisclosure(props);
  // A new array retires both positional rows and Copy all, but not the summary row itself.
  const [snapshot, setSnapshot] = useState({ items, revision: 0 });
  const { revision } = snapshot;
  if (snapshot.items !== items) {
    setSnapshot({ items, revision: revision + 1 });
    return null;
  }

  const onCopy = copyWriter(props);
  const root = css({ minWidth: 0 }, style);
  return (
    <div className={root.class}>
      <Summary
        rows={toRows(props, panel, onCopy)}
        copyRevision={onCopy && revision}
        mono={mono && items.length > 0}
        {...{ debug, theme }}
      />
      <HistoryPanel panel={panel}>
        {panel?.expanded && (
          <History
            {...{ items, revision, getOccurrenceKey, renderItem, mono, debug, theme, onCopy }}
            shown={shownCount(items.length, tail)}
          />
        )}
      </HistoryPanel>
    </div>
  );
}

/**
 * Helpers:
 */
function toRows<E extends t.EventWithKind>(
  props: t.EventsView.Props<E>,
  panel?: t.Panel,
  onCopy?: t.EventsView.OnCopy<E>,
): t.KeyValue.Item.Row[] {
  const { items, renderItem, labels, theme, tail } = props;
  const latest = items.at(-1);
  const copy = onCopy && {
    'aria-label': 'Copy all events',
    onCopy: () => onCopy({ scope: 'all', items: items.slice() }),
  };

  return [
    {
      k: labels?.latest ?? 'latest event',
      v: latest ? renderLatest(latest, renderItem) : <KeyValue.EmptyValue />,
    },
    {
      id: 'events',
      copy,
      k: labels?.events ?? 'events',
      v: <ValueContent {...{ items, tail, renderItem, theme, panel }} externalHistory />,
    },
  ];
}

function renderLatest<E extends t.EventWithKind>(
  event: E,
  renderItem: t.EventsView.Props<E>['renderItem'],
) {
  const value = renderItem ? renderItem(event) : event.kind;
  if (Is.string(value) || Is.number(value)) return value;
  return <div className={valueContentStyle.class}>{value}</div>;
}
