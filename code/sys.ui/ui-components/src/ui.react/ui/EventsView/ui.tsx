import { KeyValue } from '../KeyValue/mod.ts';
import { css, D, Is, type t } from './common.ts';
import { shownCount } from './u.ts';
import { History } from './ui.History.tsx';
import { HistoryPanel } from './ui.History.Panel.tsx';
import { ValueContent, valueContentStyle } from './ui.Value.Content.tsx';
import { useDisclosure } from './use.Disclosure.ts';

export function EventsView<E extends t.EventWithKind>(props: t.EventsView.Props<E>) {
  const { items, mono, debug, theme, style, mode = D.mode, tail, getOccurrenceKey, renderItem } =
    props;
  const panel = useDisclosure(props);
  const isCount = mode === 'count';

  /**
   * Render:
   */
  const styles = {
    base: css({ minWidth: 0 }),
    list: css({ display: 'contents' }),
  };
  return (
    <div className={isCount ? css(styles.base, style).class : styles.list.class}>
      <KeyValue.UI
        items={toRows(props, panel)}
        layout={{ kind: 'table' }}
        keySelectable={isCount ? false : undefined}
        mono={mono && items.length > 0}
        debug={debug}
        theme={theme}
        style={isCount ? undefined : style}
      />
      <HistoryPanel panel={panel}>
        {panel?.expanded && (
          <History
            {...{ items, getOccurrenceKey, renderItem, mono, debug, theme }}
            shown={shownCount(items.length, tail)}
          />
        )}
      </HistoryPanel>
    </div>
  );
}

function toRows<E extends t.EventWithKind>(
  props: t.EventsView.Props<E>,
  panel?: t.Panel,
): t.KeyValue.Item.Row[] {
  const { items, renderItem, labels, theme, mode = D.mode, tail } = props;
  const latest = items.at(-1);

  return [
    {
      k: labels?.latest ?? 'latest event',
      v: latest ? renderLatest(latest, renderItem) : <KeyValue.EmptyValue />,
    },
    {
      k: labels?.events ?? 'events',
      v: <ValueContent {...{ items, mode, tail, renderItem, theme, panel }} externalHistory />,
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
