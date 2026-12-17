import { useState } from 'react';

import {
  act,
  afterEach,
  beforeEach,
  describe,
  DomMock,
  expect,
  it,
  type t,
  TestReact,
  within,
} from '../../../-test.ts';
import { CssVar, DataAttr, Is, Style } from '../common.ts';
import { KeyValue } from '../mod.ts';
import {
  currentBoundary,
  currentCells,
  currentSelector,
  entryChange,
  firstBoundary,
  focusRoot,
  navigationChange,
  row,
  target,
  visibleBackground,
} from './u.fixture.cursor.ts';
import { commandKey, keydown, nonCommandKey } from './u.fixture.keyboard.ts';

describe('KeyValue.UI: cursor navigation', () => {
  DomMock.init({ beforeEach, afterEach });

  for (const mode of ['static', 'reorder'] as const) {
    it(`${mode}: keeps the root outline when the current row belongs to another table`, async () => {
      const changes: t.KeyValue.Cursor.Change[] = [];
      const cursor: t.KeyValue.Cursor.Props = {
        model: { current: target('status') },
        arrival: false,
        onChange: (e) => changes.push(e),
      };
      const reorder = mode === 'reorder' ? { onChange() {} } : undefined;
      using view = await TestReact.render(
        <>
          <KeyValue.UI
            items={[{ ...row('name'), v: <KeyValue.ActionButton label='Save' /> }]}
            cursor={cursor}
            reorder={reorder}
          />
          <KeyValue.UI items={[row('status')]} cursor={cursor} reorder={reorder} />
        </>,
      );
      const first = focusRoot(view.container);
      const second = first.nextElementSibling as HTMLElement;
      const action = within(first).getByRole('button', { name: 'Save' });
      expect([first.tabIndex, second.tabIndex]).to.eql([0, 0]);
      expect(document.activeElement).to.equal(first);
      expect(first.querySelector(currentSelector)).to.equal(null);
      expect(settledOutlineColor(first)).to.be.ok.and.not.equal('transparent');

      act(() => action.focus());
      expect(document.activeElement).to.equal(action);
      expect(settledOutlineColor(action, '--sys-button-focus-rest')).to.be.ok.and.not.equal(
        'transparent',
      );

      act(() => second.focus());
      expect(document.activeElement).to.equal(second);
      expect(currentBoundary(second).textContent).to.include('status');
      expect(settledOutlineColor(second)).to.equal('transparent');
      expect(changes).to.be.empty;
    });

    it(`${mode}: browses from a focused root before and after the host clears the cursor`, async () => {
      const { Table, changes, clear } = controlledCursor({
        items: [{ k: 'no ID' }, row('alpha'), row('bravo'), { k: 'no ID here either' }],
        reorder: mode === 'reorder'
          ? { getItemId: (_item, index) => String(index), onChange() {} }
          : undefined,
      });
      using view = await TestReact.render(<Table />);
      const root = focusRoot(view.container);
      expect(changes).to.be.empty;
      expect(root.querySelector(currentSelector)).to.equal(null);
      expect(settledOutlineColor(root)).to.be.ok.and.not.equal('transparent');

      expect(keydown(root, 'ArrowDown').defaultPrevented).to.be.true;
      expect(navigationChange(changes[0]).next.current).to.eql(target('alpha'));
      expect(settledOutlineColor(root)).to.equal('transparent');
      expect(visibleBackground(currentBoundary(root))).to.be.true;

      clear();
      expect(document.activeElement).to.equal(root);
      expect(root.querySelector(currentSelector)).to.equal(null);
      expect(settledOutlineColor(root)).to.be.ok.and.not.equal('transparent');
      expect(keydown(root, 'ArrowUp').defaultPrevented).to.be.true;
      const change = navigationChange(changes[1]);
      expect(change.previous.current).to.be.undefined;
      expect(change.next.current).to.eql(target('bravo'));
    });
  }

  it('empty cursor → consumes only entry keys on a focused root with a target', async () => {
    const changes: t.KeyValue.Cursor.Change[] = [];
    const cursor = { onChange: (e: t.KeyValue.Cursor.Change) => changes.push(e) };
    const items = [{ ...row('alpha'), v: <button type='button'>action</button> }];
    using view = await TestReact.render(
      <>
        <KeyValue.UI items={items} cursor={{ ...cursor, entry: false }} />
        <KeyValue.UI items={[{ k: 'no ID' }]} cursor={cursor} />
        <KeyValue.UI items={items} cursor={cursor} />
      </>,
    );
    const [disabled, noTarget, enabled] = Array.from(view.container.children) as HTMLElement[];
    const button = within(enabled).getByRole('button');
    expect(keydown(enabled, 'ArrowDown').defaultPrevented).to.be.false; // Not focused yet.
    expect(keydown(enabled, 'Enter').defaultPrevented).to.be.false;
    for (const el of [disabled, noTarget, button]) {
      act(() => el.focus());
      expect(keydown(el, 'ArrowDown').defaultPrevented).to.be.false;
      expect(keydown(el, 'Enter').defaultPrevented).to.be.false;
    }
    act(() => enabled.focus());
    expect(keydown(enabled, 'Enter', { shiftKey: true }).defaultPrevented).to.be.false;
    expect(keydown(enabled, 'Home').defaultPrevented).to.be.false;
    expect(keydown(enabled, 'ArrowDown', { altKey: true }).defaultPrevented).to.be.false;
    expect(keydown(enabled, 'Tab').defaultPrevented).to.be.false;
    expect(keydown(enabled, 'Tab', { shiftKey: true }).defaultPrevented).to.be.false;
    expect(changes).to.be.empty;
  });

  it('Option-click → focuses the root, then ArrowDown moves to the next row', async () => {
    const { Table, changes } = controlledCursor({ items: [row('alpha'), row('bravo')] });
    using view = await TestReact.render(<Table />);
    const root = view.container.firstElementChild as HTMLElement;
    act(() => DomMock.Mouse.click(firstBoundary(root), { altKey: true }));
    expect(document.activeElement).to.equal(root);
    expect(entryChange(changes[0]).next.current).to.eql(target('alpha'));
    expect(keydown(root, 'ArrowDown').defaultPrevented).to.be.true;
    expect(navigationChange(changes[1]).next.current).to.eql(target('bravo'));
  });

  it('vertical navigation from either lane → adjacent row without a lane', async () => {
    const { Table, changes } = controlledCursor({
      items: [row('alpha'), row('bravo')],
      current: target('alpha'),
    });
    using view = await TestReact.render(<Table />);
    const root = focusRoot(view.container);
    const option = { altKey: true };
    expect(keydown(root, 'ArrowLeft').defaultPrevented).to.be.false;
    expect(changes).to.be.empty;

    keydown(root, 'ArrowLeft', option);
    expect(currentBoundary(root).getAttribute(DataAttr.currentPart)).to.equal('key');
    keydown(root, 'ArrowRight', option);
    expect(currentBoundary(root).getAttribute(DataAttr.currentPart)).to.equal('value');
    keydown(root, 'ArrowDown');
    keydown(root, 'ArrowLeft', option);
    keydown(root, 'ArrowUp');
    expect(currentBoundary(root).hasAttribute(DataAttr.currentPart)).to.be.false;

    expect(navigation(changes)).to.eql([
      ['cursor:left', { path: ['alpha'], part: 'key' }],
      ['cursor:right', { path: ['alpha'], part: 'value' }],
      ['cursor:next', target('bravo')],
      ['cursor:left', { path: ['bravo'], part: 'key' }],
      ['cursor:previous', target('alpha')],
    ]);
  });

  it('Option+ArrowRight enters the value lane → Option+ArrowLeft moves to the key lane', async () => {
    const { Table, changes } = controlledCursor({ items: [row('alpha'), row('bravo')] });
    using view = await TestReact.render(<Table />);
    const root = focusRoot(view.container);
    const option = { altKey: true };

    expect(keydown(root, 'ArrowRight', option).defaultPrevented).to.be.true;
    const entry = entryChange(changes[0]);
    expect(entry.entry).to.equal('option-arrow-right');
    expect(entry.next.current).to.eql({ path: ['alpha'], part: 'value' });
    expectCurrentLane(root, 'value');

    expect(keydown(root, 'ArrowLeft', option).defaultPrevented).to.be.true;
    const move = navigationChange(changes[1]);
    expect(move.command.name).to.equal('cursor:left');
    expect(move.next.current).to.eql({ path: ['alpha'], part: 'key' });
    expectCurrentLane(root, 'key');
  });

  it('Option+ArrowUp/Down moves by hr-delimited blocks', async () => {
    const { Table, changes } = controlledCursor({
      items: [
        row('alpha'),
        { kind: 'hr' },
        row('bravo'),
        row('charlie'),
        { kind: 'hr' },
        { id: 'title', kind: 'title', v: 'Title' },
        row('delta'),
      ],
      current: KeyValue.Cursor.target(['alpha'], 'value'),
    });
    using view = await TestReact.render(<Table />);
    const root = focusRoot(view.container);
    const option = { altKey: true };
    expect(keydown(root, 'ArrowDown', option).defaultPrevented).to.be.true;
    expect(keydown(root, 'ArrowDown').defaultPrevented).to.be.true;
    keydown(root, 'ArrowDown', option);
    keydown(root, 'ArrowUp', option);
    keydown(root, 'ArrowUp', option);

    expect(navigation(changes)).to.eql([
      ['cursor:next-block', target('bravo')],
      ['cursor:next', target('charlie')],
      ['cursor:next-block', target('title')],
      ['cursor:previous-block', target('charlie')],
      ['cursor:previous-block', target('bravo')],
    ]);
  });

  it('Home/End and platform command arrows move to the edges of the current scope', async () => {
    const { Table, changes } = controlledCursor({
      items: [
        row('alpha'),
        row('bravo'),
        { kind: 'hr' },
        { id: 'group', kind: 'group', items: [row('one'), row('two')] },
        row('charlie'),
      ],
      current: KeyValue.Cursor.target(['bravo'], 'value'),
    });
    using view = await TestReact.render(<Table />);
    const root = focusRoot(view.container);
    const command = commandKey();
    expect(keydown(root, 'ArrowDown', command).defaultPrevented).to.be.true;
    expect(keydown(root, 'Home').defaultPrevented).to.be.true;
    expect(keydown(root, 'End').defaultPrevented).to.be.true;
    expect(keydown(root, 'ArrowUp', command).defaultPrevented).to.be.true;
    keydown(root, 'ArrowDown');
    keydown(root, 'ArrowDown', { altKey: true });
    keydown(root, 'Enter');
    keydown(root, 'ArrowDown', command);
    expect(keydown(root, 'ArrowDown', nonCommandKey()).defaultPrevented).to.be.false;

    expect(navigation(changes)).to.eql([
      ['cursor:last', target('charlie')],
      ['cursor:first', target('alpha')],
      ['cursor:last', target('charlie')],
      ['cursor:first', target('alpha')],
      ['cursor:next', target('bravo')],
      ['cursor:next-block', target('group')],
      ['cursor:enter', target('group', 'one')],
      ['cursor:last', target('group', 'two')],
    ]);
  });

  it('Enter descends through groups → Escape exits the lane, then each scope', async () => {
    const { Table, changes } = controlledCursor({
      items: [
        { k: 'Not addressable' },
        {
          id: 'group',
          kind: 'group',
          items: [
            row('bravo.one'),
            { id: 'group.two', kind: 'group', items: [row('two.a'), row('two.b')] },
          ],
        },
        row('charlie'),
      ],
    });
    using view = await TestReact.render(<Table />);
    const root = focusRoot(view.container);
    expect(keydown(root, 'Enter').defaultPrevented).to.be.true;
    expect(navigationChange(changes[0]).key).to.equal('Enter');
    keydown(root, 'Enter');
    keydown(root, 'ArrowRight', { altKey: true });
    keydown(root, 'Escape');
    keydown(root, 'ArrowDown');
    keydown(root, 'Enter');
    keydown(root, 'Escape');
    keydown(root, 'Escape');
    keydown(root, 'ArrowDown');
    keydown(root, 'Escape');

    expect(navigation(changes)).to.eql([
      ['cursor:first', target('group')],
      ['cursor:enter', target('group', 'bravo.one')],
      ['cursor:right', { path: ['group', 'bravo.one'], part: 'value' }],
      ['cursor:exit', target('group', 'bravo.one')],
      ['cursor:next', target('group', 'group.two')],
      ['cursor:enter', target('group', 'group.two', 'two.a')],
      ['cursor:exit', target('group', 'group.two')],
      ['cursor:exit', target('group')],
      ['cursor:next', target('charlie')],
      ['cursor:exit', undefined],
    ]);
    expect(root.querySelector(currentSelector)).to.equal(null);
  });

  it('disabled keyboard navigation → no root tab stop or arrow handling', async () => {
    const changes: t.KeyValue.Cursor.Change[] = [];
    using view = await TestReact.render(
      <KeyValue.UI
        items={[row('alpha'), row('bravo')]}
        cursor={{
          model: { current: target('alpha') },
          navigation: false,
          onChange: (e) => changes.push(e),
        }}
      />,
    );
    const root = view.container.firstElementChild as HTMLElement;
    expect(root.tabIndex).to.equal(-1);
    expect(keydown(root, 'ArrowDown').defaultPrevented).to.be.false;
    expect(changes).to.be.empty;
  });
});

function controlledCursor(
  args: Pick<t.KeyValue.Props, 'items' | 'reorder'> & { current?: t.KeyValue.Cursor.Target },
) {
  const { items, reorder, current } = args;
  const changes: t.KeyValue.Cursor.Change[] = [];
  let clear!: () => void;
  function Table() {
    const [model, setModel] = useState<t.KeyValue.Cursor.Model>({ current });
    clear = () => setModel({});
    return (
      <KeyValue.UI
        items={items}
        reorder={reorder}
        cursor={{
          model,
          onChange(e) {
            changes.push(e);
            setModel(e.next);
          },
        }}
      />
    );
  }
  return { Table, changes, clear: () => act(clear) };
}

function navigation(changes: readonly t.KeyValue.Cursor.Change[]) {
  return changes.map((change) => {
    const { command, next } = navigationChange(change);
    return [command.name, next.current];
  });
}

function expectCurrentLane(root: HTMLElement, lane: t.KeyValue.Cursor.Part) {
  const cells = currentCells(root);
  const other = lane === 'key' ? 'value' : 'key';
  expect(currentBoundary(root).getAttribute(DataAttr.currentPart)).to.equal(lane);
  expect(cells[lane].getAttribute(DataAttr.cellCurrent)).to.equal('true');
  expect(cells[other].hasAttribute(DataAttr.cellCurrent)).to.be.false;
  expect(visibleBackground(cells[lane])).to.be.true;
}

/** Read the settled declarations, not mock matching of :focus-visible or browser paint. */
function settledOutlineColor(el: HTMLElement, restVar: `--${string}` = CssVar.focusRest) {
  const selector = `.${el.className}`;
  const rules = Style.Dom.stylesheet().rules.items;
  const style = (selector: string) =>
    rules.find((e) => e.selector === selector && !e.rule.startsWith('@media'))?.style;
  const outline = style(`${selector}:focus-visible`)?.outline;
  if (Is.str(outline) && outline.includes(`var(${restVar})`)) return style(selector)?.[restVar];
}
