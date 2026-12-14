import React, { useState } from 'react';
import {
  act,
  afterAll,
  beforeAll,
  describe,
  DomMock,
  expect,
  it,
  TestReact,
} from '../../../-test.ts';
import { key } from '../../Button/-test/u.fixture.ts';
import type { t } from '../common.ts';
import { BulletList } from '../mod.ts';

const cells: readonly t.BulletList.Item[] = [
  { id: 'A' },
  { id: 'B' },
  { id: 'C' },
  { id: 'D' },
  { kind: 'content', key: 'help', render: () => 'Help' },
  { id: 'F' },
  { id: 'G' },
  { id: 'H' },
];

describe('BulletList keyboard focus', () => {
  DomMock.init({ beforeAll, afterAll });

  it('vertical arrows → skip unavailable actions without selecting or activating them', async () => {
    const activations: string[] = [];
    using res = await TestReact.render(
      <BulletList.UI
        items={[{ id: 'A' }, { id: 'B', enabled: false }, { id: 'C' }]}
        selected='B'
        onActivate={({ id }) => activations.push(id)}
      />,
    );
    const [a, b, c] = buttons(res.container);
    act(() => a.focus());
    move(a, 'ArrowDown', c);
    stop(c, 'ArrowDown');
    move(c, 'ArrowUp', a);
    stop(a, 'ArrowUp');
    expect([a, b, c].map((el) => el.tabIndex)).to.eql([0, -1, 0]);
    const selected = [a, b, c].filter((el) => el.getAttribute('aria-pressed') === 'true');
    expect(selected).to.eql([b]);
    expect(activations).to.eql([]);
    act(() => b.focus());
    ignore(b, 'ArrowDown');
    ignore(b, 'ArrowUp');
    ignore(a, 'ArrowDown'); // Dispatch on A while B still has focus.
    act(() => a.focus());
    move(a, 'ArrowDown', c);
    key(c, 'keydown', 'Enter');
    key(c, 'keyup', 'Enter');
    expect(activations).to.eql(['C']);
    expect(b.getAttribute('aria-pressed')).to.eql('true');
  });

  it('ragged rows → traverse by column or preserve the nearest row across columns', async () => {
    for (const dir of ['ltr', 'rtl'] as const) {
      const items = Array.from({ length: 11 }, (_, i) => ({ id: `item-${i + 1}` }));
      const activated: string[] = [];
      using res = await TestReact.render(
        <BulletList.UI
          items={items}
          columns={3}
          style={{ direction: dir }}
          selected='item-5'
          onActivate={({ id }) => activated.push(id)}
        />,
      );
      const nodes = buttons(res.container);
      const at = (n: number) => nodes[n - 1];
      const forward = dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
      const backward = dir === 'rtl' ? 'ArrowRight' : 'ArrowLeft';
      act(() => at(1).focus());
      stop(at(1), 'ArrowUp');
      // Row-major slots: 1  2  3
      //                  4  5  6
      //                  7  8  9
      //                 10 11  ·
      const order = [1, 4, 7, 10, 2, 5, 8, 11, 3, 6, 9];
      for (let i = 1; i < order.length; i++) {
        move(at(order[i - 1]), 'ArrowDown', at(order[i]));
      }
      stop(at(9), 'ArrowDown');
      for (let i = order.length - 1; i > 0; i--) {
        move(at(order[i]), 'ArrowUp', at(order[i - 1]));
      }
      act(() => at(10).focus());
      ignore(at(10), backward);
      move(at(10), forward, at(11));
      move(at(11), forward, at(9));
      ignore(at(9), forward);
      move(at(9), backward, at(8));
      expect(nodes.filter((el) => el.getAttribute('aria-pressed') === 'true')).to.eql([at(5)]);
      expect(nodes.map((el) => el.tabIndex)).to.eql(items.map(() => 0));
      expect(activated).to.eql([]);
    }
  });

  it('empty columns → continue vertically but do not jump horizontally', async () => {
    const items: readonly t.BulletList.Item[] = [
      { id: 'A' },
      { id: 'disabled', enabled: false },
      { id: 'C' },
      { id: 'D' },
      { kind: 'content', key: 'help', render: () => 'Help' },
      { id: 'F' },
    ];
    using res = await TestReact.render(<BulletList.UI items={items} columns={3} />);
    const [, , c, d, f] = buttons(res.container);
    act(() => d.focus());
    ignore(d, 'ArrowRight');
    move(d, 'ArrowDown', c);
    move(c, 'ArrowUp', d);
    act(() => f.focus());
    ignore(f, 'ArrowLeft');
  });

  it('unavailable rows → search above, never below, in the adjacent column', async () => {
    const items: readonly t.BulletList.Item[] = [
      { id: 'A' },
      { id: 'B', enabled: false },
      { id: 'C' },
      { id: 'D' },
      { id: 'E' },
      { kind: 'content', key: 'help', render: () => 'Help' },
    ];
    using res = await TestReact.render(<BulletList.UI items={items} columns={2} />);
    const [a, , c, d, e] = buttons(res.container);
    act(() => a.focus());
    ignore(a, 'ArrowRight');
    move(a, 'ArrowDown', c);
    move(c, 'ArrowRight', d);
    move(d, 'ArrowUp', e);
    move(e, 'ArrowRight', d);
    move(d, 'ArrowLeft', c);
  });

  it('layout rerender → navigation uses the current resolved column count', async () => {
    let update!: (value: number) => void;
    function Host() {
      const [columns, setColumns] = useState(3);
      update = setColumns;
      return <BulletList.UI items={cells} columns={columns} />;
    }
    using res = await TestReact.render(<Host />);
    const [, b, , d, , , h] = buttons(res.container);
    act(() => b.focus());
    move(b, 'ArrowDown', h);
    move(h, 'ArrowUp', b);
    act(() => update(2.9));
    move(b, 'ArrowDown', d);
  });

  it('a single enabled action → vertical arrows stop; horizontal arrows remain unhandled', async () => {
    using res = await TestReact.render(<BulletList.UI items={[{ id: 'A' }]} />);
    const [a] = buttons(res.container);
    act(() => a.focus());
    stop(a, 'ArrowUp');
    stop(a, 'ArrowDown');
    ignore(a, 'ArrowLeft');
    ignore(a, 'ArrowRight');
  });

  it('content controls and nested lists → keep their own keys at the edges', async () => {
    using res = await TestReact.render(
      <BulletList.UI
        items={[
          { id: 'A' },
          {
            kind: 'content',
            key: 'nested',
            render: () => (
              <>
                <textarea aria-label='Notes' />
                <BulletList.UI items={[{ id: 'X' }, { id: 'Y' }]} />
              </>
            ),
          },
          { id: 'B' },
        ]}
      />,
    );
    const [a, x, y, b] = buttons(res.container);
    const notes = res.container.querySelector('textarea')!;
    act(() => notes.focus());
    ignore(notes, 'ArrowDown');
    act(() => x.focus());
    move(x, 'ArrowDown', y);
    stop(y, 'ArrowDown');
    move(y, 'ArrowUp', x);
    stop(x, 'ArrowUp');
    act(() => a.focus());
    move(a, 'ArrowDown', b);
  });

  it('shadow-root mount → stop at vertical edges and leave content keys unhandled', async () => {
    using host = await TestReact.render(null);
    const shadow = host.container.attachShadow({ mode: 'open' });
    using res = await TestReact.render(
      <BulletList.UI
        columns={3}
        items={[
          { id: '1' },
          { id: '2' },
          { kind: 'content', key: 'notes', render: () => <textarea aria-label='Notes' /> },
          { id: '4' },
        ]}
      />,
    );
    shadow.append(res.container);
    const [one, two, four] = buttons(res.container);
    const notes = res.container.querySelector('textarea')!;
    const down = (el: HTMLElement) => key(el, 'keydown', 'ArrowDown', { composed: true });

    act(() => one.focus());
    expect(document.activeElement).to.equal(host.container);
    expect(shadow.activeElement).to.equal(one);
    expect(down(one).defaultPrevented).to.eql(true);
    expect(shadow.activeElement).to.equal(four);
    expect(down(four).defaultPrevented).to.eql(true);
    expect(shadow.activeElement).to.equal(two);
    expect(down(two).defaultPrevented).to.eql(true);
    expect(shadow.activeElement).to.equal(two);
    act(() => notes.focus());
    expect(down(notes).defaultPrevented).to.eql(false);
    expect(shadow.activeElement).to.equal(notes);
  });

  it('modified, composing, canceled and unrelated keys → leave focus alone', async () => {
    using res = await TestReact.render(<BulletList.UI items={[{ id: 'A' }, { id: 'B' }]} />);
    const [a] = buttons(res.container);
    act(() => a.focus());
    const ignored = [
      { altKey: true },
      { ctrlKey: true },
      { metaKey: true },
      { shiftKey: true },
      { isComposing: true },
    ];
    for (const init of ignored) {
      expect(key(a, 'keydown', 'ArrowDown', init).defaultPrevented).to.eql(false);
      expect(document.activeElement).to.equal(a);
    }
    for (const value of ['Tab', 'Escape']) {
      expect(key(a, 'keydown', value).defaultPrevented).to.eql(false);
      expect(document.activeElement).to.equal(a);
    }
    a.addEventListener('keydown', (e) => e.preventDefault(), { once: true });
    expect(key(a, 'keydown', 'ArrowDown').defaultPrevented).to.eql(true);
    expect(document.activeElement).to.equal(a);
  });
});

function buttons(root: HTMLElement) {
  return [...root.querySelectorAll<HTMLElement>('[role="button"]')];
}

type Arrow = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight';

function move(source: HTMLElement, value: Arrow, destination: HTMLElement) {
  expect(key(source, 'keydown', value).defaultPrevented).to.eql(true);
  expect(document.activeElement).to.equal(destination);
}

function stop(source: HTMLElement, value: Arrow) {
  expect(key(source, 'keydown', value).defaultPrevented).to.eql(true);
  expect(document.activeElement).to.equal(source);
}

function ignore(source: HTMLElement, value: Arrow) {
  const before = document.activeElement;
  expect(key(source, 'keydown', value).defaultPrevented).to.eql(false);
  expect(document.activeElement).to.equal(before);
}
