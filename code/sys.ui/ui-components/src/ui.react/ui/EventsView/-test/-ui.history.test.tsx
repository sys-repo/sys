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

function openHistory(container: HTMLElement, total = 2) {
  act(() => within(container).getByRole('button', { name: number.format(total) }).click());
  return history(container);
}

function history(container: HTMLElement) {
  const panel = within(container).getByRole('region', { name: 'Event history' });
  const roots = panel.querySelectorAll<HTMLElement>('[tabindex="0"]');
  expect(roots.length).to.eql(1);
  return { panel, root: roots[0] };
}

/** Locate the two value cells independently of the content supplied by the event renderer. */
function eventValueCells(container: HTMLElement) {
  const latestKey = within(container).getByText('latest event');
  const latest = latestKey.nextElementSibling as HTMLElement;
  const occurrence = history(container).root.querySelector<HTMLElement>(
    '[data-keyvalue-item-boundary] > div > :last-child',
  )!;
  return [latest, occurrence] as const;
}

function expectContinuation(root: HTMLElement, description: string) {
  const view = within(root);
  const glyph = view.getByText('…');
  const text = view.getByText(description);
  expect(glyph.getAttribute('aria-hidden')).to.eql('true');
  expect(text.closest('[aria-hidden="true"], [aria-live], [role="status"]')).to.eql(null);
  expect(glyph.closest('[tabindex], [data-keyvalue-cursor-path]')).to.equal(root);
  expect(root.querySelectorAll('[data-keyvalue-cursor-path]').length).to.eql(5);
}

describe('EventsView history', () => {
  DomMock.init({ beforeAll, afterAll });

  it('mark a bounded tail → skip the marker and preserve the selected event on append', async () => {
    const items = Array.from({ length: 6 }, (_, index) => ({
      kind: `sample:${index}`,
      key: String(index),
    }));
    const next = [...items, { kind: 'sample:6', key: '6' }];
    type Input = { items: typeof items; tail?: number };
    let update!: (next: Input) => void;
    function Host() {
      const [input, set] = useState<Input>({ items, tail: 5 });
      update = set;
      return <EventsView.UI {...input} getOccurrenceKey={(event) => event.key} />;
    }
    using res = await TestReact.render(<Host />);
    const { panel, root } = openHistory(res.container, items.length);
    const view = within(panel);
    const singular = `${number.format(1)} earlier event not shown`;
    expectContinuation(root, singular);
    act(() => root.focus());
    keydown(root, 'ArrowUp');
    expect(ordinal(root)).to.eql(number.format(2));
    keydown(root, 'ArrowDown');
    expect(ordinal(root)).to.eql(number.format(2));
    keydown(root, 'Escape');
    keydown(root, 'Enter');
    expect(ordinal(root)).to.eql(number.format(6));
    const selected = current(root);
    // The newest occurrence has key "5", the same as an unkeyed sixth child's fallback index.
    act(() => update({ items: next }));
    expect(view.queryByText('…')).to.eql(null);
    expect(view.queryByText(singular)).to.eql(null);
    expect(view.getAllByText('sample:5')).to.have.length(1);
    expect(current(root) === selected).to.eql(true);
    act(() => update({ items: next, tail: 5 }));
    expectContinuation(root, `${number.format(2)} earlier events not shown`);
    expect(current(root) === selected).to.eql(true);
    expect(document.activeElement === root).to.eql(true);
  });

  it('open a partial tail → report only older supplied events in standalone count history', async () => {
    const items = Array.from({ length: 1_000 }, () => older);
    const closed = { expanded: false, onToggle: () => {} };
    const open = { ...closed, expanded: true };
    const cases = [
      [() => <EventsView.UI items={items} tail={5} disclosure={closed} />, 0],
      [() => <EventsView.UI items={items} tail={0} disclosure={open} />, 0],
      [() => <EventsView.UI items={[]} tail={5} disclosure={open} />, 0],
      [() => <EventsView.UI items={items} tail={5} mode='list' />, 0],
      [() => <EventsView.Value items={items} tail={5} disclosure={open} />, 0],
      [() => <EventsView.UI items={items} tail={5} disclosure={open} />, 1],
    ] as const;
    const message = `${number.format(995)} earlier events not shown`;
    for (const [render, expected] of cases) {
      using res = await TestReact.render(render());
      const view = within(res.container);
      expect(view.queryAllByText('…')).to.have.length(expected);
      expect(view.queryAllByText(message)).to.have.length(expected);
    }
  });

  it('move the cursor → do not rerender event labels', async () => {
    const rendered: string[] = [];
    using res = await TestReact.render(
      <EventsView.UI
        items={[older, newer]}
        getOccurrenceKey={(event) => event.key}
        renderItem={(event) => {
          rendered.push(event.key);
          return event.kind;
        }}
      />,
    );
    const { root } = openHistory(res.container);
    expect(rendered).to.include(older.key);
    const before = rendered.length;
    act(() => root.focus());
    keydown(root, 'ArrowDown');
    expect(ordinal(root)).to.eql(number.format(2));
    keydown(root, 'ArrowDown');
    expect(ordinal(root)).to.eql(number.format(1));
    expect(rendered.length).to.eql(before);
  });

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

  it('replace a snapshot or lose a unique key → do not restore the retired selection', async () => {
    const items = [older, newer];
    const getOccurrenceKey = (event: typeof older) => event.key;
    const cases = [
      { updated: [...items] },
      { updated: [newer, older, newer], getOccurrenceKey },
      { updated: [older, { ...newer, key: ' ' }], getOccurrenceKey, firstOrdinal: 1 },
    ];
    for (const { updated, getOccurrenceKey, firstOrdinal } of cases) {
      let replace!: (next: readonly typeof older[]) => void;
      const Host = () => {
        const [snapshot, set] = useState<readonly typeof older[]>(items);
        replace = set;
        return <EventsView.UI items={snapshot} getOccurrenceKey={getOccurrenceKey} />;
      };
      using res = await TestReact.render(<Host />);
      const { root } = openHistory(res.container);
      act(() => root.focus());
      keydown(root, 'ArrowDown');
      expect(ordinal(root)).to.eql(number.format(2));
      act(() => replace(updated));
      expect(current(root)).to.eql(null);
      if (firstOrdinal !== undefined) {
        keydown(root, 'ArrowDown');
        expect(ordinal(root)).to.eql(number.format(firstOrdinal));
        keydown(root, 'Escape');
      }
      act(() => replace(items));
      expect(current(root)).to.eql(null);
      expect(document.activeElement === root).to.eql(true);
    }
  });

  it('render a kind or scalar → both latest and history delegate hints to the cell', async () => {
    const items = [older];
    const disclosure = { expanded: true, onToggle: () => {} };
    for (const value of [undefined, 'Rendered label', 0] as const) {
      const rendered: typeof older[] = [];
      const renderItem = value === undefined ? undefined : (event: typeof older) => {
        rendered.push(event);
        return value;
      };
      using res = await TestReact.render(
        <EventsView.UI {...{ items, disclosure, renderItem }} mono />,
        { strict: false },
      );
      const cells = eventValueCells(res.container);
      const text = String(value ?? older.kind);
      let clipped = cells[0];
      for (const cell of cells) {
        Object.defineProperties(cell, {
          scrollWidth: { value: 140 },
          clientWidth: { get: () => cell === clipped ? 80 : 140 },
        });
      }
      for (clipped of cells) {
        for (const cell of cells) {
          const label = within(cell.parentElement!).getByText(text);
          const { MouseEvent } = label.ownerDocument.defaultView!;
          const pointer = (type: string) => new MouseEvent(type, { bubbles: true });
          act(() => label.dispatchEvent(pointer('pointerover')));
          expect(cell.getAttribute('title')).to.eql(cell === clipped ? text : null);
          act(() => label.dispatchEvent(pointer('pointerout')));
        }
      }
      expect(rendered).to.eql(renderItem ? [older, older] : []);
    }
  });

  it('render an empty result → do not substitute the event kind', async () => {
    for (const value of ['', null, undefined] as const) {
      using res = await TestReact.render(
        <EventsView.UI
          items={[older]}
          disclosure={{ expanded: true, onToggle: () => {} }}
          renderItem={() => value}
        />,
      );
      const cells = eventValueCells(res.container);
      expect(cells.map((cell) => cell.textContent)).to.eql(['', '']);
    }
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
