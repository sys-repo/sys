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
import { keydown } from '../../KeyValue/-test/u.fixture.keyboard.ts';
import {
  appended,
  changingItems,
  current,
  cursorRoot,
  history,
  newer,
  number,
  older,
  openDisclosure,
  openHistory,
} from './u.fixture.ts';

const ordinal = (root: HTMLElement) => current(root)?.querySelector('span')?.textContent;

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

  it('Left on the focused history root → close and return focus with or without a current row', async () => {
    using res = await TestReact.render(<EventsView.UI items={[older, newer]} />);
    const { count, panel, root } = openHistory(res.container);
    act(() => root.focus());
    expect(current(root)).to.eql(null);
    expect(keydown(root, 'ArrowLeft').defaultPrevented).to.be.true;
    expect(panel.hidden).to.eql(true);
    expect(document.activeElement).to.equal(count);

    const reopened = openHistory(res.container);
    act(() => reopened.root.focus());
    keydown(reopened.root, 'Enter');
    expect(current(reopened.root)).not.to.eql(null);
    expect(keydown(reopened.root, 'ArrowLeft').defaultPrevented).to.be.true;
    expect(panel.hidden).to.eql(true);
    expect(document.activeElement).to.equal(count);
  });

  it('nested history → Left returns one level, eviction returns to the surviving table', async () => {
    const details = (
      <EventsView.UI items={[appended]} renderItem={(e) => <a href='#info'>{e.kind}</a>} />
    );
    const { Host, replace } = changingItems(EventsView.UI, {
      items: [older, newer],
      getOccurrenceKey: (event) => event.key,
      copy: () => Promise.resolve(),
      renderItem: (event) => event === older ? details : event.kind,
    });
    using res = await TestReact.render(<Host />);
    const view = within(res.container);
    const count = view.getByRole('button', { name: number.format(2) });
    const summary = count.closest<HTMLElement>(cursorRoot)!;
    act(() => count.focus());
    keydown(count, 'ArrowRight');
    expect(document.activeElement).to.equal(count);
    const panel = view.getByRole('region', { name: 'Event history' });
    const parent = panel.querySelector<HTMLElement>(cursorRoot)!;
    act(() => parent.focus());
    expect(current(parent)).to.equal(null);
    keydown(parent, 'ArrowUp');
    const row = current(parent)!;
    const trigger = within(parent).getByRole('button', { name: number.format(1) });
    expect(row.contains(trigger)).to.be.true;

    const enterChild = () => {
      act(() => trigger.focus());
      keydown(trigger, 'ArrowRight');
      expect(document.activeElement).to.equal(trigger);
      const { root } = history(parent);
      act(() => root.focus());
      expect(current(root)).to.equal(null);
      keydown(root, 'Enter');
      expect(current(root)?.textContent).to.include(appended.kind);
      expect(current(parent)).to.equal(row);
      expect(current(summary)?.contains(count)).to.be.true;
      return root;
    };

    const child = enterChild();
    const link = within(child).getByRole('link');
    act(() => link.focus());
    expect(keydown(link, 'ArrowLeft').defaultPrevented).to.be.false;
    expect(document.activeElement).to.equal(link);
    keydown(link, 'Escape');
    expect(document.activeElement).to.equal(child);
    keydown(child, 'ArrowLeft');
    expect(document.activeElement).to.equal(trigger);
    expect(trigger.getAttribute('aria-expanded')).to.equal('false');
    expect(panel.hidden).to.be.false;
    expect(current(parent)).to.equal(row);

    enterChild();
    await replace([newer]);
    expect(document.activeElement).to.equal(parent);
    expect(current(parent)).to.equal(null);
    keydown(parent, 'ArrowLeft');
    expect(panel.hidden).to.be.true;
    expect(document.activeElement).to.equal(count);
    expect(current(summary)?.contains(count)).to.be.true;
  });

  it('Left closes history in a shadow root → return focus to the count', async () => {
    using host = await TestReact.render(null);
    // React may try to refocus the shadow host during commit. This div is not focusable
    // in a browser; the DOM mock would accept its programmatic focus.
    host.container.focus = () => {};
    const shadow = host.container.attachShadow({ mode: 'open' });
    using res = await TestReact.render(<EventsView.UI items={[older]} />);
    shadow.append(res.container);
    const { count, panel, root } = openHistory(res.container, 1);
    act(() => root.focus());
    expect(shadow.activeElement).to.equal(root);

    expect(keydown(root, 'ArrowLeft', { composed: true }).defaultPrevented).to.be.true;
    expect(panel.hidden).to.eql(true);
    expect(shadow.activeElement).to.equal(count);
  });

  it('host moves focus during a shadow-root collapse → keep the new focus', async () => {
    for (const destination of ['inside', 'outside'] as const) {
      using host = await TestReact.render(<button type='button'>Outside</button>);
      const shadow = host.container.attachShadow({ mode: 'open' });
      const outside = within(host.container).getByRole('button', { name: 'Outside' });
      const Host = () => {
        const [expanded, setExpanded] = useState(true);
        return (
          <>
            <button
              type='button'
              ref={(el) => {
                // This sibling commits before the viewer's focus recovery.
                if (el && !expanded) (destination === 'inside' ? el : outside).focus();
              }}
            >
              Inside
            </button>
            <EventsView.UI
              items={[older]}
              disclosure={{ expanded, onToggle: setExpanded }}
            />
          </>
        );
      };
      using res = await TestReact.render(<Host />);
      shadow.append(res.container);
      const { panel, root } = history(res.container);
      const inside = within(res.container).getByRole('button', { name: 'Inside' });
      act(() => root.focus());
      expect(shadow.activeElement).to.equal(root);

      expect(keydown(root, 'ArrowLeft', { composed: true }).defaultPrevented).to.be.true;
      expect(panel.hidden).to.eql(true);
      const focused = destination === 'inside' ? shadow.activeElement : document.activeElement;
      expect(focused, destination).to.equal(destination === 'inside' ? inside : outside);
    }
  });

  it('history Left → ignore other owners and let a controlled host decline without moving focus', async () => {
    const requests: boolean[] = [];
    using res = await TestReact.render(
      <EventsView.UI
        items={[older, newer]}
        disclosure={{ expanded: true, onToggle: (next) => requests.push(next) }}
        renderItem={(event) => {
          if (event.key === older.key) return <a href='#detail'>{event.key}</a>;
          return <button type='button'>{event.key}</button>;
        }}
      />,
    );
    const { panel, root } = history(res.container);
    const view = within(panel);
    for (const control of [view.getByRole('link'), view.getByRole('button')]) {
      act(() => control.focus());
      expect(keydown(control, 'ArrowLeft').defaultPrevented).to.be.false;
      expect(keydown(root, 'ArrowLeft').defaultPrevented).to.be.false;
      expect(document.activeElement).to.equal(control);
    }
    act(() => root.focus());
    expect(keydown(root, 'ArrowRight').defaultPrevented).to.be.false;
    const handled = DomMock.Keyboard.keydownEvent('ArrowLeft', { bubbles: true, cancelable: true });
    handled.preventDefault();
    act(() => root.dispatchEvent(handled));
    expect(requests).to.eql([]);
    keydown(root, 'Enter');
    keydown(root, 'ArrowDown');
    expect(current(root)?.textContent).to.include(older.key);
    expect(keydown(root, 'ArrowLeft').defaultPrevented).to.be.true;
    expect(requests).to.eql([false]);
    expect(keydown(root, 'ArrowLeft', { repeat: true }).defaultPrevented).to.be.true;
    expect(requests).to.eql([false]);
    expect(current(root)?.textContent).to.include(older.key);
    expect(document.activeElement).to.equal(root);
    for (const key of ['ArrowLeft', 'ArrowRight']) {
      expect(keydown(root, key, { altKey: true }).defaultPrevented).to.be.false;
    }
    expect(requests).to.eql([false]);
    for (const flag of ['ctrlKey', 'metaKey', 'shiftKey', 'isComposing'] as const) {
      keydown(root, 'ArrowLeft', { [flag]: true });
      expect(requests, flag).to.eql([false]);
    }
    expect(panel.hidden).to.eql(false);
    expect(document.activeElement).to.equal(root);
  });

  it('inset dashed rules → divide numbered rows only', async () => {
    const events = Array.from({ length: 6 }, (_, index) => ({ kind: `sample:${index}` }));
    const cases = [
      { items: events.slice(1), tail: 5, ruled: 4, omitted: false },
      { items: events, tail: 5, ruled: 4, omitted: true },
      { items: events, tail: 1, ruled: 0, omitted: true },
      { items: events.slice(-1), tail: 1, ruled: 0, omitted: false },
    ];
    for (const { items, tail, ruled, omitted } of cases) {
      using res = await TestReact.render(<EventsView.UI {...{ items, tail }} />);
      const { root } = openHistory(res.container, items.length);
      expect(root.children.length).to.eql(tail + Number(omitted));
      const styles = Array.from(root.children, (row) => (row as HTMLElement).style);
      for (const [index, style] of styles.entries()) {
        const hasRule = index < ruled;
        expect(style.backgroundPosition).to.eql(hasRule ? 'left 13px bottom 0px' : '');
        if (hasRule) expect(style.backgroundImage).to.match(/^repeating-linear-gradient\(/);
        else expect(style.backgroundImage).to.eql('');
      }
    }
  });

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
    const closed = { ...openDisclosure, expanded: false };
    const cases = [
      [() => <EventsView.UI items={items} tail={5} disclosure={closed} />, 0],
      [() => <EventsView.UI items={items} tail={0} disclosure={openDisclosure} />, 0],
      [() => <EventsView.UI items={[]} tail={5} disclosure={openDisclosure} />, 0],
      [() => <EventsView.Value items={items} tail={5} disclosure={openDisclosure} />, 0],
      [() => <EventsView.UI items={items} tail={5} disclosure={openDisclosure} />, 1],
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
    const { Host, replace } = changingItems(EventsView.UI, {
      items: [older, newer],
      tail: 3,
      getOccurrenceKey: (event) => event.key,
    });
    using res = await TestReact.render(<Host />);
    const { root } = openHistory(res.container);
    act(() => root.focus());
    expect(current(root)).to.eql(null);
    expect(keydown(root, 'Enter').defaultPrevented).to.be.true;
    expect(ordinal(root)).to.eql(number.format(2));
    keydown(root, 'ArrowDown');
    expect(ordinal(root)).to.eql(number.format(1));
    await replace([older, newer, appended]);
    expect(ordinal(root)).to.eql(number.format(1));
    await replace([newer, appended]);
    expect(current(root)).to.eql(null);
    expect(document.activeElement === root).to.eql(true);
    keydown(root, 'ArrowUp');
    expect(ordinal(root)).to.eql(number.format(1));
    keydown(root, 'Escape');
    expect(current(root)).to.eql(null);
    expect(document.activeElement === root).to.eql(true);
  });

  it('replace a focused keyless link → recover to history unless the host already moved focus', async () => {
    let replace!: (event: typeof older) => void;
    function Host() {
      const [event, set] = useState(older);
      replace = set;
      return (
        <>
          <button
            type='button'
            ref={(el) => {
              if (event === appended) el?.focus();
            }}
          >
            Outside
          </button>
          <EventsView.UI
            items={[event]}
            renderItem={(event) => <a href={`#${event.key}`}>{event.key}</a>}
          />
        </>
      );
    }
    using res = await TestReact.render(<Host />);
    const { root } = openHistory(res.container, 1);
    const link = () => within(root).getByRole('link');
    act(() => link().focus());
    expect(ordinal(root)).to.eql(number.format(1));
    act(() => replace(newer));
    expect(document.activeElement).to.equal(root);
    expect(current(root)).to.eql(null);
    expect(keydown(root, 'Enter').defaultPrevented).to.be.true;
    expect(document.activeElement).to.equal(root);
    act(() => link().focus());
    act(() => replace(appended));
    const outside = within(res.container).getByRole('button', { name: 'Outside' });
    expect(document.activeElement).to.equal(outside);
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
      const { Host, replace } = changingItems(EventsView.UI, { items, getOccurrenceKey });
      using res = await TestReact.render(<Host />);
      const { root } = openHistory(res.container);
      act(() => root.focus());
      keydown(root, 'ArrowDown');
      expect(ordinal(root)).to.eql(number.format(2));
      await replace(updated);
      expect(current(root)).to.eql(null);
      if (firstOrdinal !== undefined) {
        keydown(root, 'ArrowDown');
        expect(ordinal(root)).to.eql(number.format(firstOrdinal));
        keydown(root, 'Escape');
      }
      await replace(items);
      expect(current(root)).to.eql(null);
      expect(document.activeElement === root).to.eql(true);
    }
  });

  it('render a kind or scalar → both latest and history delegate hints to the cell', async () => {
    const items = [older];
    for (const value of [undefined, 'Rendered label', 0] as const) {
      const rendered: typeof older[] = [];
      const renderItem = value === undefined ? undefined : (event: typeof older) => {
        rendered.push(event);
        return value;
      };
      using res = await TestReact.render(
        <EventsView.UI items={items} disclosure={openDisclosure} renderItem={renderItem} mono />,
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
        <EventsView.UI items={[older]} disclosure={openDisclosure} renderItem={() => value} />,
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
    expect(ordinal(root)).to.eql(number.format(2));
    const descendant = within(panel).getByRole('button', { name: 'older' });
    act(() => descendant.focus());
    expect(ordinal(root)).to.eql(number.format(1));
    expect(keydown(descendant, 'ArrowDown').defaultPrevented).to.be.false;
    expect(current(root)?.contains(descendant)).to.be.true;
    expect(document.activeElement).to.equal(descendant);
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
