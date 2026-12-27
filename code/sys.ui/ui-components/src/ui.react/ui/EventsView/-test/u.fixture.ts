import { createElement, useState } from 'react';
import { act, expect, within } from '../../../-test.ts';
import { Schedule, type t } from '../common.ts';

/** Two distinct occurrences of the same kind, then a different kind. */
export const older = { kind: 'view:open', key: 'older', message: 'private sentinel' };
export const newer = { ...older, key: 'newer' };
export const appended = { ...older, kind: 'view:close', key: 'appended' };
export const openDisclosure = { expanded: true, onToggle() {} };
export const number = new Intl.NumberFormat();
export const cursorRoot = '[data-keyvalue-cursor-root="true"]';

export function update(fn: () => void) {
  return act(() => {
    fn();
    return Schedule.micro();
  });
}

/** Replace only the supplied snapshot, keeping the same viewer mounted. */
export function changingItems(UI: t.EventsView.Lib['UI'], props: t.EventsView.Props<typeof older>) {
  let replace!: (items: typeof props.items) => void;
  function Host() {
    const [items, setItems] = useState(props.items);
    replace = setItems;
    return createElement(UI<typeof older>, { ...props, items });
  }
  return { Host, replace: (items: typeof props.items) => update(() => replace(items)) };
}

export function current(root: HTMLElement) {
  return root.querySelector('[data-keyvalue-cursor-current="true"]');
}

export function history(container: HTMLElement) {
  const panel = within(container).getByRole('region', { name: 'Event history' });
  const roots = panel.querySelectorAll<HTMLElement>('[tabindex="0"]');
  expect(roots).to.have.length(1);
  expect(roots[0].matches(cursorRoot)).to.be.true;
  return { panel, root: roots[0] };
}

export function openHistory(container: HTMLElement, total = 2) {
  const count = within(container).getByRole('button', { name: number.format(total) });
  act(() => count.click());
  return { count, ...history(container) };
}
