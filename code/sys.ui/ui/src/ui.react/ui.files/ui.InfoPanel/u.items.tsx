import { D, Is, KeyValue, type t } from './common.ts';
import { ErrorMessage } from './ui.ErrorMessage.tsx';
import { StatusTitle } from './ui.StatusTitle.tsx';
import { resolveFields } from './u.fields.ts';
import { formatCapabilities } from './u.items.Capabilities.tsx';

type Input = Pick<
  t.Files.InfoPanel.Props,
  'events' | 'fields' | 'theme' | 'title' | 'snapshot' | 'transport'
>;

/**
 * Convert a Files client snapshot into KeyValue rows.
 */
export function toItems(input: Input): t.KeyValue.Item[] {
  const theme = input.theme;
  const fields = resolveFields(input.fields);
  const snapshot = input.snapshot;
  const items: t.KeyValue.Item[] = [];

  fields.forEach((field) => {
    if (field === 'title') {
      items.push({ id: 'title', kind: 'title', v: title(input, fields) });
    }
    if (field === 'status') {
      const v = snapshot?.status ?? <KeyValue.EmptyValue />;
      items.push({ id: 'status', k: 'status', v, mono: true });
    }
    if (field === 'transport' && canShowTransport(input)) {
      items.push({
        id: 'transport',
        kind: 'row',
        k: 'network',
        v: transportButton(input),
      });
    }
    if (field === 'fidelity' && !Is.nil(snapshot?.capabilities?.fidelity)) {
      items.push({ id: 'fidelity', k: 'fidelity', v: snapshot.capabilities.fidelity, mono: true });
    }
    if (field === 'capabilities' && !Is.nil(snapshot?.capabilities)) {
      items.push({
        id: 'capabilities',
        k: 'capabilities',
        v: formatCapabilities(snapshot.capabilities),
        mono: true,
      });
    }
    if (field === 'error' && snapshot?.status === 'error' && !Is.nil(snapshot.error)) {
      items.push({
        id: 'error',
        k: 'error',
        v: <ErrorMessage value={snapshot.error} theme={theme} />,
        mono: true,
      });
    }
    if (field === 'events' && canShowEvents(snapshot)) {
      const enabled = input.events?.enabled;
      items.push(
        KeyValue.Switches.toItem(
          {
            id: 'events',
            value: enabled,
            tooltip: enabled ? 'events on' : 'events off',
            onToggle: (e) => input.events?.onToggle?.(e.next),
          },
          { theme },
        ),
      );
    }
  });

  return items;
}

/**
 * Helpers:
 */
function title(input: Input, fields: readonly t.Files.InfoPanel.Field[]): t.KeyValue.Item.Title['v'] {
  const label = input.title ?? D.title;
  if (!fields.includes('title.status')) return label;
  return [
    label,
    <StatusTitle
      status={input.snapshot?.status}
      showLabel={fields.includes('title.status.label')}
      theme={input.theme}
    />,
  ];
}

function transportButton(input: Input) {
  const ready = input.snapshot?.status === 'ready';
  const label = ready ? 'disconnect' : 'connect';
  const action = ready ? input.transport?.onDisconnect : input.transport?.onConnect;

  return <KeyValue.ActionButton label={label} enabled={!!action} onClick={() => action?.()} />;
}

function canShowTransport(input: Input): boolean {
  const transport = input.transport;
  return !!(transport?.onConnect || transport?.onDisconnect);
}

function canShowEvents(snapshot?: t.Files.InfoPanel.Snapshot): boolean {
  return snapshot?.status === 'ready' && snapshot.capabilities?.watch === true;
}

