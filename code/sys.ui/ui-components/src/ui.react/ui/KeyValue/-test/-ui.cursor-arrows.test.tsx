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
import { SAMPLE } from '../-spec/-u.sample.items.tsx';
import { DataAttr } from '../common.ts';
import { KeyValue } from '../mod.ts';
import { currentBoundary, cursorRoot, navigationChange, row, target } from './u.fixture.cursor.ts';
import { keydown } from './u.fixture.keyboard.ts';

describe('KeyValue.UI: arrows from focused controls', () => {
  DomMock.init({ beforeEach, afterEach });

  for (const mode of ['static', 'projection', 'reorder'] as const) {
    it(`${mode}: C2 → ↓ browses Delta → ↑ browses Charlie`, async () => {
      const changes: t.KeyValue.Cursor.Change[] = [];
      const items = SAMPLE.items('links')!.slice(0, 5);
      function Host() {
        const [model, setModel] = useState(SAMPLE.cursor('links'));
        return (
          <KeyValue.UI
            items={items}
            animation={mode === 'projection'}
            reorder={mode === 'reorder' ? { onChange() {} } : undefined}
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
      using view = await TestReact.render(<Host />);
      const root = cursorRoot(view.container);
      const link = within(root).getByText('C2').closest('a')!;
      act(() => link.focus());
      const fill = currentBoundary(root).style.backgroundColor;
      expect(keydown(link, 'ArrowDown').defaultPrevented).to.be.true;
      expect(document.activeElement).to.equal(root);
      expect(currentBoundary(root).textContent).to.include('Delta');
      expect(currentBoundary(root).style.backgroundColor).to.equal(fill);
      expect(root.style.animationName).to.equal('none');
      keydown(root, 'ArrowUp');
      expect(currentBoundary(root).textContent).to.include('Charlie');
      expect(document.activeElement).to.equal(root);
      expect(changes.map((e) => navigationChange(e).command.name)).to.eql([
        'cursor:next',
        'cursor:previous',
      ]);
    });
  }

  it('focus and arrows preserve numeric and escaped string IDs through the DOM', async () => {
    const changes: t.KeyValue.Cursor.Change[] = [];
    const items: t.KeyValue.Item[] = [{
      id: '123',
      kind: 'group',
      items: [{ id: '0', k: <a href='/first'>First</a> }, row('a/b~c')],
    }];
    function Host() {
      const [model, setModel] = useState<t.KeyValue.Cursor.Model>({});
      const onChange: t.KeyValue.Cursor.ChangeHandler = (e) => {
        changes.push(e);
        setModel(e.next);
      };
      return <KeyValue.UI items={items} cursor={{ model, onChange }} />;
    }
    using view = await TestReact.render(<Host />);
    const root = cursorRoot(view.container);
    const link = within(root).getByRole('link');
    act(() => link.focus());
    expect(changes[0]?.next.current).to.eql(target('123', '0'));
    expect(currentBoundary(root).contains(link)).to.be.true;
    const fill = currentBoundary(root).style.backgroundColor;
    expect(keydown(link, 'ArrowDown').defaultPrevented).to.be.true;
    const change = navigationChange(changes[1]);
    expect(change.next.current).to.eql(target('123', 'a/b~c'));
    expect(KeyValue.Cursor.cmd(change.previous, items, change.command)).to.eql(change.next);
    expect(document.activeElement).to.equal(root);
    expect(currentBoundary(root).textContent).to.include('a/b~c');
    expect(currentBoundary(root).style.backgroundColor).to.equal(fill);
  });

  it('uses the focused sibling scope but reports the real previous model and a replayable command', async () => {
    const previous = { current: target('alpha') };
    const changes: t.KeyValue.Cursor.Change[] = [];
    const items: t.KeyValue.Item[] = [
      row('alpha'),
      {
        id: 'group',
        kind: 'group',
        items: [
          { id: 'charlie', k: <button type='button'>C</button> },
          { k: 'unaddressable' },
          row('delta'),
        ],
      },
    ];
    function Host() {
      const [model, setModel] = useState<t.KeyValue.Cursor.Model>(previous);
      const onChange: t.KeyValue.Cursor.ChangeHandler = (e) => {
        changes.push(e);
        if (e.reason === 'cursor:navigation') setModel(e.next);
      };
      return <KeyValue.UI items={items} cursor={{ model, onChange }} />;
    }
    using view = await TestReact.render(<Host />);
    const root = cursorRoot(view.container);
    const button = within(root).getByRole('button');
    act(() => button.focus());
    expect(keydown(button, 'ArrowUp').defaultPrevented).to.be.false;
    expect(document.activeElement).to.equal(button);
    expect(keydown(button, 'ArrowDown').defaultPrevented).to.be.true;
    expect(changes).to.have.length(2);
    const change = navigationChange(changes[1]);
    expect(change.previous).to.equal(previous);
    expect(change.key).to.equal('ArrowDown');
    expect(change.next.current).to.eql(target('group', 'delta'));
    expect(KeyValue.Cursor.cmd(previous, items, change.command)).to.eql(change.next);
    expect(document.activeElement).to.equal(root);
  });

  it('declined, late or redirected adoption never moves focus away from the control', async () => {
    let adopt!: (model: t.KeyValue.Cursor.Model) => void;
    const changes: t.KeyValue.Cursor.Change[] = [];
    const items = [{ ...row('a'), v: <a href='/a'>A</a> }, row('b'), row('c')];
    function Host() {
      const [model, setModel] = useState<t.KeyValue.Cursor.Model>({ current: target('a') });
      adopt = setModel;
      const onChange: t.KeyValue.Cursor.ChangeHandler = (e) => {
        changes.push(e);
        if (changes.length === 2) setModel({ current: target('c') });
      };
      return <KeyValue.UI items={items} cursor={{ model, onChange }} />;
    }
    using view = await TestReact.render(<Host />);
    const root = cursorRoot(view.container);
    const link = within(root).getByRole('link');
    act(() => link.focus());
    keydown(link, 'ArrowDown');
    expect(document.activeElement).to.equal(link);
    act(() => adopt(changes[0].next));
    expect(document.activeElement).to.equal(link);
    act(() => adopt(changes[0].previous));
    keydown(link, 'ArrowDown');
    expect(currentBoundary(root).getAttribute(DataAttr.cursorPath)).to.equal('/c');
    expect(document.activeElement).to.equal(link);
  });

  it('acceptance cannot reclaim focus when the host redirected it during the request', async () => {
    const items = [{ ...row('a'), v: <a href='/a'>A</a> }, row('b')];
    function Host() {
      const [model, setModel] = useState<t.KeyValue.Cursor.Model>({ current: target('a') });
      const onChange: t.KeyValue.Cursor.ChangeHandler = (e) => {
        setModel(e.next);
        outside.focus();
      };
      return (
        <>
          <button type='button'>Outside</button>
          <KeyValue.UI items={items} cursor={{ model, onChange }} />
        </>
      );
    }
    using view = await TestReact.render(<Host />);
    const outside = within(view.container).getByRole('button');
    const link = within(view.container).getByRole('link');
    act(() => link.focus());
    keydown(link, 'ArrowDown');
    expect(currentBoundary(view.container).getAttribute(DataAttr.cursorPath)).to.equal('/b');
    expect(document.activeElement).to.equal(outside);
  });

  it('does not cross nested roots, unaddressable items or the row Copy gutter', async () => {
    const changes: t.KeyValue.Cursor.Change[] = [];
    const cursor = {
      model: { current: target('outer') },
      onChange: (e: t.KeyValue.Cursor.Change) => changes.push(e),
    };
    const inner = [{ id: 'outer', k: <a href='/one'>Inner</a> }];
    const v = (
      <>
        <KeyValue.UI items={inner} cursor={cursor} />
        <KeyValue.UI items={inner} />
        <KeyValue.UI items={inner} cursor={{ ...cursor, enabled: false }} />
      </>
    );
    const copy = { 'aria-label': 'Copy', onCopy: () => Promise.resolve() };
    const items: t.KeyValue.Item[] = [
      { ...row('outer'), copy, v },
      {
        id: 'group',
        kind: 'group',
        items: [
          { k: <button type='button'>Missing</button> },
          { id: 'dup', k: <button type='button'>Duplicate</button> },
          row('dup'),
          row('next'),
        ],
      },
      row('last'),
    ];
    using view = await TestReact.render(<KeyValue.UI items={items} cursor={cursor} />);
    const ui = within(view.container);
    const controls = [...ui.getAllByRole('link'), ...ui.getAllByRole('button')];
    expect(controls).to.have.length(6);
    for (const control of controls) {
      act(() => control.focus());
      expect(keydown(control, 'ArrowDown').defaultPrevented).to.be.false;
      expect(document.activeElement).to.equal(control);
    }
    expect(changes).to.be.empty;
  });

  it('leaves native editors, composites, popup triggers and claimed arrows alone', async () => {
    const v = (
      <>
        <input type='number' />
        <input type='range' />
        <input type='radio' />
        <textarea />
        <select />
        <span tabIndex={0} contentEditable />
        <span contentEditable='plaintext-only' suppressContentEditableWarning>
          <a href='/edit'>Editable</a>
        </span>
        <div role='listbox'>
          <button type='button'>Choice</button>
        </div>
        <button type='button' role='tab'>Tab</button>
        <button type='button' aria-haspopup='menu'>Menu</button>
        <button type='button' onKeyDown={(e) => e.preventDefault()}>Claim</button>
      </>
    );
    const changes: t.KeyValue.Cursor.Change[] = [];
    using view = await TestReact.render(
      <KeyValue.UI
        items={[row('a'), { ...row('b'), v }, row('c')]}
        cursor={{ model: { current: target('b') }, onChange: (e) => changes.push(e) }}
      />,
    );
    const root = cursorRoot(view.container);
    const controls = root.querySelectorAll<HTMLElement>(
      'input,textarea,select,span[tabindex],button,a',
    );
    expect(controls.length).to.equal(11);
    for (const el of controls) {
      act(() => el.focus());
      for (const key of ['ArrowDown', 'ArrowUp']) {
        expect(keydown(el, key).defaultPrevented).to.equal(el.textContent === 'Claim');
        expect(document.activeElement).to.equal(el);
      }
    }
    expect(changes).to.be.empty;
  });

  it('switch → ↑ browses without toggling; modifiers, composition and the last edge stay native', async () => {
    let toggles = 0;
    function Host() {
      const [model, setModel] = useState<t.KeyValue.Cursor.Model>({});
      return (
        <KeyValue.Switches.UI
          items={[{ id: 'a' }, { id: 'b', onToggle: () => toggles++ }]}
          cursor={{ model, onChange: (e) => setModel(e.next) }}
        />
      );
    }
    using view = await TestReact.render(<Host />);
    const root = cursorRoot(view.container);
    const button = within(root).getAllByRole('switch')[1];
    act(() => button.focus());
    expect(keydown(button, 'ArrowDown').defaultPrevented).to.be.false;
    const modified = [{ altKey: true }, { shiftKey: true }, { metaKey: true }, { ctrlKey: true }];
    for (const init of [{ isComposing: true }, ...modified]) {
      expect(keydown(button, 'ArrowUp', init).defaultPrevented).to.be.false;
    }
    expect(document.activeElement).to.equal(button);
    expect(keydown(button, 'ArrowUp').defaultPrevented).to.be.true;
    expect(document.activeElement).to.equal(root);
    expect(currentBoundary(root).getAttribute(DataAttr.cursorPath)).to.equal('/a');
    expect(toggles).to.equal(0);
  });
});
