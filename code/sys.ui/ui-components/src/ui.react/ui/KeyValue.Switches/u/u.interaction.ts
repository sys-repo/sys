import type { t } from '../common.ts';
import { isCursorEntryClick } from '../../KeyValue/m.Cursor/u/u.event.ts';

type CursorOptions = Pick<t.KeyValue.Cursor.Props, 'enabled' | 'entry'>;

type ToggleInput = {
  readonly item: t.KeyValueSwitches.Row;
  readonly index: number;
  readonly enabled?: boolean;
  readonly target?: t.KeyValue.Cursor.Target;
  readonly onToggle?: t.KeyValueSwitches.Item.Toggle.Handler;
};

/** Row-local switch interaction shared by label and value-side control. */
export type SwitchRowInteraction = {
  readonly value: boolean;
  readonly enabled: boolean;
  toggle(synthetic: t.ReactMouseEvent, next?: boolean): void;
};

/** Adapt the bound row toggle to clicks on the label or switch. */
export function toInteraction(input: ToggleInput, cursor?: CursorOptions): SwitchRowInteraction {
  const { value, toggle } = bindToggle(input);
  return {
    value,
    enabled: toggle !== undefined,
    toggle(synthetic, next) {
      if (!toggle || synthetic.defaultPrevented) return;
      if (isCursorEntryIntent(synthetic, cursor)) return;
      toggle({ kind: 'pointer', event: synthetic }, next);
    },
  };
}

/** Resolve eligibility and bind the same toggle intent for every activation source. */
export function bindToggle(input: ToggleInput) {
  const { item, index, enabled, onToggle: rootOnToggle, target = { path: [item.id] } } = input;
  const value = Boolean(item.value);
  const handler = item.onToggle ?? rootOnToggle;
  if (enabled === false || item.enabled === false || !handler) return { value, toggle: undefined };

  return {
    value,
    toggle(source: t.KeyValueSwitches.Item.Toggle.Source, next = !value) {
      handler({
        current: value,
        next,
        item,
        index,
        command: { name: 'keyvalue-switches:toggle', payload: { target, next } },
        source,
        synthetic: source.kind === 'pointer' ? source.event : undefined,
      });
    },
  };
}

function isCursorEntryIntent(event: t.ReactMouseEvent, cursor?: CursorOptions): boolean {
  if (!cursor || cursor.enabled === false) return false;
  // The native button also emits clicks for keyboard and assistive activation.
  if (event.detail === 0 && event.currentTarget.getAttribute('role') === 'switch') return false;
  return isCursorEntryClick(event, cursor.entry);
}
