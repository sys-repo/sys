import { within } from '../../../-test.ts';
import { update } from './u.fixture.ts';

export function controls(container: HTMLElement) {
  const view = within(container);
  const button = (name: string) => view.getByRole('button', { name });
  const click = (name: string) => update(() => button(name).click());
  const names = () =>
    view.queryAllByRole('button', { name: /^Copy/ }).map((el) => el.getAttribute('aria-label'));
  const status = (name: string) => {
    const row = button(name).closest<HTMLElement>('[data-keyvalue-copy-row]')!;
    return within(row).getByRole('status').textContent;
  };
  return { button, click, names, status };
}

/** Capture default writes without touching the system clipboard. Restore on disposal. */
export function recordClipboard() {
  const writes: string[] = [];
  const original = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
  const writeText = (text: string) => {
    writes.push(text);
    return Promise.resolve();
  };
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
  return {
    writes,
    [Symbol.dispose]() {
      if (original) Object.defineProperty(navigator, 'clipboard', original);
      else Reflect.deleteProperty(navigator, 'clipboard');
    },
  };
}
