import { useState } from 'react';
import { EventsView } from '@sys/ui-components/react/event';
import {
  act,
  afterAll,
  beforeAll,
  describe,
  DomMock,
  expect,
  it,
  TestReact,
  within,
} from '../../../-test.ts';

const older = { kind: 'sample:repeat', key: 'older' };
const newer = { kind: 'sample:repeat', key: 'newer' };
const appended = { kind: 'sample:append', key: 'appended' };
const number = new Intl.NumberFormat();
const current = (root: HTMLElement) => root.querySelector('[data-keyvalue-cursor-current="true"]');
const ordinal = (root: HTMLElement) => current(root)?.querySelector('span')?.textContent;

function keydown(target: HTMLElement, key: string) {
  const e = DomMock.Keyboard.keydownEvent(key, { bubbles: true, cancelable: true });
  act(() => target.dispatchEvent(e));
  return e.defaultPrevented;
}

function openHistory(container: HTMLElement) {
  act(() => within(container).getByRole('button', { name: number.format(2) }).click());
  return history(container);
}

function history(container: HTMLElement) {
  const panel = within(container).getByRole('region', { name: 'Event history' });
  const roots = panel.querySelectorAll<HTMLElement>('[tabindex="0"]');
  expect(roots.length).to.eql(1);
  return { panel, root: roots[0] };
}

describe('EventsView history', () => {
  DomMock.init({ beforeAll, afterAll });

  it('browse repeated events → keep the selected key on append, clear it on eviction', async () => {
    let replace!: (next: readonly typeof older[]) => void;
    function Host() {
      const [items, set] = useState<readonly typeof older[]>([older, newer]);
      replace = set;
      return <EventsView.UI items={items} tail={3} getOccurrenceKey={(e) => e.key} />;
    }
    using res = await TestReact.render(<Host />);
    const { root } = openHistory(res.container);
    act(() => root.focus());
    expect(current(root)).to.eql(null);
    expect(keydown(root, 'Enter')).to.eql(true);
    expect(ordinal(root)).to.eql(number.format(2));
    keydown(root, 'ArrowDown');
    expect(ordinal(root)).to.eql(number.format(1));
    act(() => replace([older, newer, appended]));
    expect(ordinal(root)).to.eql(number.format(1));
    act(() => replace([newer, appended]));
    expect(current(root)).to.eql(null);
    expect(document.activeElement === root).to.eql(true);
    keydown(root, 'ArrowUp');
    expect(ordinal(root)).to.eql(number.format(1));
    keydown(root, 'Escape');
    expect(current(root)).to.eql(null);
    expect(document.activeElement === root).to.eql(true);
  });

  it('replace a snapshot or make a key ambiguous → do not restore the retired selection', async () => {
    for (const keyed of [false, true]) {
      const items = [older, newer];
      let replace!: (next: readonly typeof older[]) => void;
      const Host = () => {
        const [snapshot, set] = useState<readonly typeof older[]>(items);
        replace = set;
        const getOccurrenceKey = keyed ? (event: typeof older) => event.key : undefined;
        return <EventsView.UI items={snapshot} getOccurrenceKey={getOccurrenceKey} />;
      };
      using res = await TestReact.render(<Host />);
      const { root } = openHistory(res.container);
      act(() => root.focus());
      keydown(root, 'ArrowDown');
      expect(ordinal(root)).to.eql(number.format(2));
      act(() => replace(keyed ? [newer, older, newer] : [...items]));
      expect(current(root)).to.eql(null);
      act(() => replace(items));
      expect(current(root)).to.eql(null);
      expect(document.activeElement === root).to.eql(true);
    }
  });

  it('hover clipped text → add a title only while the label overflows', async () => {
    const first = { ...older, kind: 'sample:long:waiting-for-confirmation' };
    const replacement = { ...first, kind: 'sample:updated' };
    let replace!: (next: typeof first) => void;
    function Host() {
      const [item, set] = useState(first);
      replace = set;
      return (
        <EventsView.UI
          items={[item, appended]}
          getOccurrenceKey={(e) => e.key}
          renderItem={(e) =>
            e.key === appended.key
              ? <a href='#caller' title='Caller tooltip'>Caller link</a>
              : e.kind}
        />
      );
    }
    using res = await TestReact.render(<Host />);
    const { panel } = openHistory(res.container);
    const view = within(panel);
    const text = view.getByText(first.kind);
    const link = view.getByRole('link', { name: 'Caller link' });
    const pointer = (el: HTMLElement, type: 'pointerover' | 'pointerout') => {
      const { MouseEvent } = el.ownerDocument.defaultView!;
      act(() => el.dispatchEvent(new MouseEvent(type, { bubbles: true })));
    };
    let width = 80;
    let reads = 0;
    Object.defineProperties(text, {
      scrollWidth: { get: () => (++reads, 140) },
      clientWidth: { get: () => width },
    });
    expect(text.hasAttribute('title')).to.eql(false);
    pointer(link, 'pointerover');
    expect(link.getAttribute('title')).to.eql('Caller tooltip');
    expect(reads).to.eql(0);
    pointer(text, 'pointerover');
    expect(text.getAttribute('title')).to.eql(first.kind);
    pointer(text, 'pointerout');
    expect(text.hasAttribute('title')).to.eql(false);
    width = 140;
    pointer(text, 'pointerover');
    expect(text.hasAttribute('title')).to.eql(false);
    pointer(text, 'pointerout');
    width = 80;
    pointer(text, 'pointerover');
    expect(text.getAttribute('title')).to.eql(first.kind);
    expect(reads).to.eql(3);
    act(() => replace(replacement));
    expect(view.getByText(replacement.kind).hasAttribute('title')).to.eql(false);
  });

  it('host collapse → recover from a removed descendant without taking outside focus', async () => {
    let expand!: (next: boolean) => void;
    function Host() {
      const [expanded, set] = useState(true);
      expand = set;
      return (
        <>
          <button type='button'>Outside</button>
          <EventsView.UI
            items={[older, appended]}
            disclosure={{ expanded, onToggle: set }}
            renderItem={(e) => <button type='button'>{e.key}</button>}
          />
        </>
      );
    }
    using res = await TestReact.render(<Host />);
    const view = within(res.container);
    const { panel, root } = history(res.container);
    act(() => root.focus());
    keydown(root, 'ArrowDown');
    const selection = current(root);
    const descendant = within(panel).getByRole('button', { name: 'older' });
    act(() => descendant.focus());
    expect(keydown(descendant, 'ArrowDown')).to.eql(false);
    expect(current(root) === selection).to.eql(true);
    act(() => expand(false));
    expect(document.activeElement).to.equal(view.getByRole('button', { name: number.format(2) }));
    expect(panel.childElementCount).to.eql(0);

    const outside = view.getByRole('button', { name: 'Outside' });
    act(() => expand(true));
    expect(current(history(res.container).root)).to.eql(null);
    act(() => outside.focus());
    act(() => expand(false));
    expect(document.activeElement === outside).to.eql(true);
  });
});
