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
import { CssVar, Is, Style } from '../common.ts';
import { KeyValue } from '../mod.ts';
import {
  controlledCursor,
  currentBoundary,
  currentSelector,
  cursorRoot,
  entryChange,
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
    it(`${mode}: shared cursor → keep root focus and leave another table’s row alone`, async () => {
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
      for (const shiftKey of [false, true]) {
        expect(keydown(first, 'Tab', { shiftKey }).defaultPrevented).to.be.false;
      }
      expect(keydown(first, 'Escape').defaultPrevented).to.be.false;
      expect(changes).to.be.empty;
      expect(document.activeElement).to.equal(first);

      // The host declines focus entry. Escape still has no local row to resume.
      act(() => action.focus());
      expect(keydown(action, 'Escape').defaultPrevented).to.be.false;
      expect(document.activeElement).to.equal(action);
      expect(settledOutlineColor(action, '--sys-button-focus-rest')).to.be.ok.and.not.equal(
        'transparent',
      );

      act(() => second.focus());
      expect(document.activeElement).to.equal(second);
      expect(currentBoundary(second).textContent).to.include('status');
      expect(settledOutlineColor(second)).to.equal('transparent');
      expect(changes).to.have.length(1);
      expect(entryChange(changes[0]).entry).to.equal('focus');
      expect(changes[0].next.current).to.eql(target('name'));
    });

    it(`${mode}: browses from a focused root before and after the host clears the cursor`, async () => {
      const before = { k: 'no ID' };
      const after = { k: 'no ID here either' };
      const getItemId: t.KeyValue.Reorder.GetItemId = (item) => {
        if (item === before) return 'before';
        if (item === after) return 'after';
        return item.id;
      };
      const { Table, changes, clear } = controlledCursor({
        items: [before, row('alpha'), row('bravo'), after],
        reorder: mode === 'reorder' ? { getItemId, onChange() {} } : undefined,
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

  it('shared nested cursor → enter locally only when the host adopts the request', async () => {
    const items = [row('first'), row('last')];
    const group: t.KeyValue.Item.Group = { kind: 'group', id: 'g', items: [row('child')] };
    const previous = { current: target('g', 'child') };
    const changes: t.KeyValue.Cursor.Change[] = [];
    let adopt = false;
    function Host() {
      const [model, setModel] = useState<t.KeyValue.Cursor.Model>(previous);
      const cursor: t.KeyValue.Cursor.Props = {
        model,
        onChange(e) {
          changes.push(e);
          if (adopt) setModel(e.next);
        },
      };
      return (
        <>
          <KeyValue.UI items={items} cursor={cursor} />
          <KeyValue.UI items={[group]} cursor={cursor} />
        </>
      );
    }
    using view = await TestReact.render(<Host />);
    const first = focusRoot(view.container);
    const second = first.nextElementSibling as HTMLElement;
    const remembered = currentBoundary(second);
    expect(keydown(first, 'Escape').defaultPrevented).to.be.false;
    expect(keydown(first, 'Home').defaultPrevented).to.be.false;
    expect(changes).to.be.empty;
    for (const key of ['Enter', 'ArrowDown', 'ArrowUp']) {
      expect(keydown(first, key).defaultPrevented, key).to.be.true;
      expect(changes, key).to.have.length(1);
      const change = navigationChange(changes.shift());
      expect(change.previous).to.equal(previous);
      expect(change.next.current).to.eql(target(key === 'ArrowUp' ? 'last' : 'first'));
      expect(change.command.name).to.equal('cursor:set');
      expect(KeyValue.Cursor.cmd(previous, items, change.command)).to.eql(change.next);
      expect(currentBoundary(second)).to.equal(remembered);
      expect(first.querySelector(currentSelector)).to.equal(null);
      expect(document.activeElement).to.equal(first);
    }

    adopt = true;
    keydown(first, 'ArrowUp');
    expect(currentBoundary(first).textContent).to.include('last');
    expect(second.querySelector(currentSelector)).to.equal(null);
    keydown(first, 'ArrowUp');
    expect(currentBoundary(first).textContent).to.include('first');
  });

  it('unresolved cursor → no entry when disabled, unaddressable or given a saved cell', async () => {
    const changes: t.KeyValue.Cursor.Change[] = [];
    const onChange = (e: t.KeyValue.Cursor.Change) => changes.push(e);
    const cursor = { model: { current: target('other', 'child') }, onChange };
    const cell = { current: { path: ['first'], part: 'key' } };
    const items = [row('first')];
    const cases: t.KeyValue.Props[] = [
      { items, cursor: { ...cursor, entry: false } },
      { items: [{ k: 'No ID' }], cursor },
      { items, cursor: { model: cell, onChange } },
    ];
    for (const props of cases) {
      using view = await TestReact.render(<KeyValue.UI {...props} />);
      const root = focusRoot(view.container);
      for (const key of ['Enter', 'ArrowDown', 'ArrowUp']) {
        expect(keydown(root, key).defaultPrevented, key).to.be.false;
      }
      expect(changes).to.be.empty;
    }
  });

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
    expect(changes).to.have.length(1);
    expect(entryChange(changes[0]).entry).to.equal('focus');
    act(() => enabled.focus());
    expect(keydown(enabled, 'Enter', { shiftKey: true }).defaultPrevented).to.be.false;
    expect(keydown(enabled, 'Home').defaultPrevented).to.be.false;
    expect(keydown(enabled, 'ArrowDown', { altKey: true }).defaultPrevented).to.be.false;
    expect(keydown(enabled, 'Tab').defaultPrevented).to.be.false;
    expect(keydown(enabled, 'Tab', { shiftKey: true }).defaultPrevented).to.be.false;
    expect(changes).to.have.length(1);
  });

  it('a custom control outside Tab order keeps focus on click after adoption', async () => {
    const items = [{ ...row('custom'), v: <span tabIndex={-1}>Details</span> }];
    const { Table, changes } = controlledCursor({ items });
    using view = await TestReact.render(<Table />);
    const details = within(view.container).getByText('Details');
    act(() => details.focus());
    expect(entryChange(changes[0]).entry).to.equal('focus');
    act(() => DomMock.Mouse.click(details));
    expect(document.activeElement).to.equal(details);
    expect(changes).to.have.length(1);
  });

  it('leaves keys inside a read-only table to the focused descendant', async () => {
    const changes: t.KeyValue.Cursor.Change[] = [];
    const nested = <KeyValue.UI items={[{ k: <span tabIndex={-1}>Details</span> }]} />;
    for (const current of [undefined, target('alpha')]) {
      using view = await TestReact.render(
        <KeyValue.UI
          items={[{ ...row('alpha'), v: nested }, row('bravo')]}
          cursor={{ model: { current }, onChange: (e) => changes.push(e) }}
        />,
      );
      const details = within(view.container).getByText('Details');
      act(() => details.focus());
      expect(document.activeElement).to.equal(details);
      expect(keydown(details, 'Enter', { altKey: true }).defaultPrevented).to.be.false;
      expect(keydown(details, 'ArrowDown').defaultPrevented).to.be.false;
      expect(keydown(details, 'Escape').defaultPrevented).to.be.false;
      expect(changes).to.be.empty;
    }
  });

  it('leaves horizontal arrows to the browser or host before and after entry', async () => {
    const { Table, changes } = controlledCursor({ items: [row('alpha'), row('bravo')] });
    using view = await TestReact.render(<Table />);
    const root = focusRoot(view.container);
    const horizontal = () => {
      for (const key of ['ArrowLeft', 'ArrowRight']) {
        expect(keydown(root, key).defaultPrevented).to.be.false;
        expect(keydown(root, key, { altKey: true }).defaultPrevented).to.be.false;
      }
    };
    horizontal();
    expect(changes).to.be.empty;
    keydown(root, 'Enter');
    horizontal();
    keydown(root, 'ArrowDown');
    keydown(root, 'ArrowUp');
    expect(navigation(changes)).to.eql([
      ['cursor:first', target('alpha')],
      ['cursor:next', target('bravo')],
      ['cursor:previous', target('alpha')],
    ]);
    expect(document.activeElement).to.equal(root);
  });

  it('PageDown/PageUp → block edges and crossings with replayable commands', async () => {
    const items: t.KeyValue.Item[] = [row('a'), { kind: 'hr' }, row('b'), row('c'), row('d')];
    const { Table, changes } = controlledCursor({ items, current: target('a') });
    using view = await TestReact.render(<Table />);
    const root = focusRoot(view.container);
    expect(keydown(root, 'PageUp').defaultPrevented).to.be.false;
    expect(keydown(root, 'ArrowDown', { altKey: true }).defaultPrevented).to.be.false;
    expect(changes).to.be.empty;

    const steps = [
      ['PageDown', 'cursor:next-block', 'b'],
      ['PageDown', 'cursor:next-block', 'd'],
      ['PageUp', 'cursor:previous-block', 'b'],
      ['PageUp', 'cursor:previous-block', 'a'],
    ] as const;
    for (const [key, command, id] of steps) {
      expect(keydown(root, key).defaultPrevented).to.be.true;
      expect(changes).to.have.length(1);
      const change = navigationChange(changes.shift());
      expect(change.key).to.equal(key);
      expect(change.command.name).to.equal(command);
      expect(change.next.current).to.eql(target(id));
      expect(KeyValue.Cursor.cmd(change.previous, items, change.command)).to.eql(change.next);
    }
  });

  it('native paging wins without a local current item and two reachable blocks', async () => {
    const plain = [{ ...row('a'), divider: 'bottom' as const }, row('b')];
    const hr = { kind: 'hr' } as const;
    const group = { id: 'g', kind: 'group', items: plain } as const;
    const divided = [row('a'), hr, group];
    const cases: [string, t.KeyValue.Item[], t.KeyValue.Cursor.Target?][] = [
      ['row-owned line', plain, target('a')],
      ['unreachable blocks', [hr, ...plain, hr, { k: 'no id' }], target('a')],
      ['ambiguous block', [...plain, hr, row('c'), row('c')], target('a')],
      ['only the parent is divided', divided, target('g', 'a')],
      ['stale item', divided, target('elsewhere')],
      ['no current item', divided],
    ];
    for (const [reason, items, current] of cases) {
      const { Table, changes } = controlledCursor({ items, current });
      using view = await TestReact.render(<Table />);
      const root = focusRoot(view.container);
      expect(keydown(root, 'PageDown').defaultPrevented, reason).to.be.false;
      expect(keydown(root, 'PageUp').defaultPrevented, reason).to.be.false;
      expect(changes, reason).to.be.empty;
    }
  });

  it('only the focused root takes an unmodified page key within a divided group', async () => {
    const children: t.KeyValue.Item[] = [
      { ...row('a'), v: <button type='button'>Action</button> },
      { kind: 'hr' },
      row('b'),
    ];
    const { Table, changes } = controlledCursor({
      items: [{ id: 'g', kind: 'group', items: children }],
      current: target('g', 'a'),
    });
    using view = await TestReact.render(<Table />);
    const root = cursorRoot(view.container);
    const button = within(root).getByRole('button');
    act(() => button.focus());
    expect(keydown(button, 'PageDown').defaultPrevented).to.be.false;
    expect(keydown(root, 'PageDown').defaultPrevented).to.be.false;
    act(() => root.focus());
    const reserved = [{ shiftKey: true }, { altKey: true }, commandKey(), { isComposing: true }];
    for (const init of reserved) {
      expect(keydown(root, 'PageDown', init).defaultPrevented).to.be.false;
    }
    expect(keydown(root, 'PageDown').defaultPrevented).to.be.true;
    expect(keydown(root, 'PageDown').defaultPrevented).to.be.false;
    expect(navigation(changes)).to.eql([['cursor:next-block', target('g', 'b')]]);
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
      current: target('bravo'),
    });
    using view = await TestReact.render(<Table />);
    const root = focusRoot(view.container);
    const command = commandKey();
    expect(keydown(root, 'ArrowDown', command).defaultPrevented).to.be.true;
    expect(keydown(root, 'Home').defaultPrevented).to.be.true;
    expect(keydown(root, 'End').defaultPrevented).to.be.true;
    expect(keydown(root, 'ArrowUp', command).defaultPrevented).to.be.true;
    keydown(root, 'ArrowDown');
    keydown(root, 'PageDown');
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

  it('Escape leaves the control, then the group, then the table cursor, one press at a time', async () => {
    const child = { ...row('child'), v: <a href='/details'>Details</a> };
    const { Table, changes } = controlledCursor({
      items: [{ id: 'group', kind: 'group', items: [child] }],
    });
    using view = await TestReact.render(<Table />);
    const root = cursorRoot(view.container);
    const link = within(root).getByRole('link');
    act(() => link.focus());
    expect(entryChange(changes[0]).next.current).to.eql(target('group', 'child'));
    const childRow = currentBoundary(root);
    expect(keydown(link, 'Escape').defaultPrevented).to.be.true;
    expect(document.activeElement).to.equal(root);
    expect(currentBoundary(root)).to.equal(childRow);
    expect(keydown(root, 'Escape', { repeat: true }).defaultPrevented).to.be.true;
    expect(changes).to.have.length(1);

    expect(keydown(root, 'Escape').defaultPrevented).to.be.true;
    expect(keydown(root, 'Escape').defaultPrevented).to.be.true;
    expect(keydown(root, 'Escape').defaultPrevented).to.be.false;
    expect(navigation(changes.slice(1))).to.eql([
      ['cursor:exit', target('group')],
      ['cursor:exit', undefined],
    ]);
  });

  it('Escape yields to a popup, modifiers, composition and focus moved by a control', async () => {
    let open = true;
    const v = (
      <button
        type='button'
        onKeyDown={(e) => {
          if (open && e.key === 'Escape') {
            open = false;
            e.preventDefault();
          }
        }}
      >
        Menu
      </button>
    );
    const { Table, changes } = controlledCursor({ items: [{ ...row('menu'), v }] });
    using view = await TestReact.render(<Table />);
    const root = cursorRoot(view.container);
    const menu = within(root).getByRole('button');
    act(() => menu.focus());
    expect(keydown(menu, 'Escape').defaultPrevented).to.be.true;
    expect(open).to.be.false;
    expect(keydown(menu, 'Escape', { shiftKey: true }).defaultPrevented).to.be.false;
    expect(keydown(menu, 'Escape', { isComposing: true }).defaultPrevented).to.be.false;
    expect(document.activeElement).to.equal(menu);
    menu.addEventListener('keydown', () => menu.blur(), { once: true });
    expect(keydown(menu, 'Escape').defaultPrevented).to.be.false;
    expect(document.activeElement).not.to.equal(root);
    act(() => menu.focus());
    expect(keydown(menu, 'Escape').defaultPrevented).to.be.true;
    expect(document.activeElement).to.equal(root);
    expect(changes).to.have.length(1);
  });

  it('leaves native Escape actions to a search field and a dialog inside the item', async () => {
    const v = (
      <>
        <input type='search' defaultValue='query' />
        <dialog open>
          <button type='button'>Dismiss</button>
        </dialog>
      </>
    );
    const { Table, changes } = controlledCursor({ items: [{ ...row('search'), v }] });
    using view = await TestReact.render(<Table />);
    const ui = within(view.container);
    for (const el of [ui.getByRole('searchbox'), ui.getByText('Dismiss')]) {
      act(() => el.focus());
      expect(keydown(el, 'Escape').defaultPrevented).to.be.false;
      expect(document.activeElement).to.equal(el);
    }
    expect(changes).to.have.length(1);
  });

  it('Escape cannot return to a different current row, an outer table or a Copy gutter', async () => {
    const changes: t.KeyValue.Cursor.Change[] = [];
    const cursor: t.KeyValue.Cursor.Props = {
      model: { current: target('alpha') },
      onChange: (e) => changes.push(e),
    };
    const copy = { label: 'Copy', write: () => Promise.resolve() };
    const childItems = [{ ...row('alpha'), v: <button type='button'>Child</button> }];
    const items = [
      { ...row('alpha'), copy, v: <KeyValue.UI items={childItems} cursor={cursor} /> },
      { ...row('bravo'), v: <span tabIndex={-1}>Details</span> },
    ];
    using view = await TestReact.render(<KeyValue.UI items={items} cursor={cursor} />);
    const root = cursorRoot(view.container);
    const ui = within(root);
    for (const el of [ui.getByText('Details'), ui.getByRole('button', { name: 'Copy' })]) {
      act(() => el.focus());
      expect(keydown(el, 'Escape').defaultPrevented).to.be.false;
      expect(document.activeElement).to.equal(el);
    }
    const button = ui.getByText('Child');
    act(() => button.focus());
    expect(keydown(button, 'Escape').defaultPrevented).to.be.true;
    expect(document.activeElement).to.equal(cursorRoot(root));
    expect(changes.map((e) => e.next.current)).to.eql([target('bravo')]);
  });

  it('host moves focus A → B → C → B → A: Escape resumes only the nearest table', async () => {
    const C = controlledCursor({
      items: [{ id: 'first', k: <button type='button'>Inspect</button> }, row('last')],
    });
    const B = controlledCursor({
      items: [row('first'), { id: 'last', k: <button type='button'>C</button>, v: <C.Table /> }],
    });
    const A = controlledCursor({
      items: [{ id: 'first', k: <button type='button'>B</button>, v: <B.Table /> }, row('last')],
    });
    using view = await TestReact.render(<A.Table />);
    const a = focusRoot(view.container);
    const b = cursorRoot(a);
    const c = cursorRoot(b);
    const press = (key: string) => keydown(document.activeElement!, key);

    // Supply focus explicitly: entering a separate table is not entering a group.
    press('Enter');
    act(() => b.focus());
    expect(B.changes).to.be.empty;
    press('ArrowUp');
    act(() => c.focus());
    expect(C.changes).to.be.empty;
    press('ArrowDown');

    // The host returns to a control. Escape must resume only its nearest table.
    const resume = (name: string, root: HTMLElement) => {
      const control = within(root).getByRole('button', { name });
      expect(currentBoundary(root).contains(control)).to.be.true;
      act(() => control.focus());
      expect(press('Escape').defaultPrevented).to.be.true;
      expect(document.activeElement).to.equal(root);
    };
    resume('Inspect', c);
    press('ArrowDown');
    resume('C', b);
    press('ArrowUp');
    resume('B', a);
    press('ArrowDown');

    const moves = ({ changes }: typeof A) => changes.map((e) => navigationChange(e).next.current);
    expect(moves(A)).to.eql([target('first'), target('last')]);
    expect(moves(B)).to.eql([target('last'), target('first')]);
    expect(moves(C)).to.eql([target('first'), target('last')]);
  });

  it('Enter descends through groups → Escape exits one scope at a time', async () => {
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
    keydown(root, 'ArrowDown');
    keydown(root, 'Enter');
    keydown(root, 'Escape');
    keydown(root, 'Escape');
    keydown(root, 'ArrowDown');
    keydown(root, 'Escape');

    expect(navigation(changes)).to.eql([
      ['cursor:first', target('group')],
      ['cursor:enter', target('group', 'bravo.one')],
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

function navigation(changes: readonly t.KeyValue.Cursor.Change[]) {
  return changes.map((change) => {
    const { command, next } = navigationChange(change);
    return [command.name, next.current];
  });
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
