import { createRef, useState } from 'react';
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
import { DataAttr } from '../common.ts';
import { KeyValue } from '../mod.ts';
import {
  boundarySelector,
  controlledCursor,
  currentBoundary,
  currentSelector,
  cursorRoot,
  entryChange,
  firstBoundary,
  focusRoot,
  row,
  target,
} from './u.fixture.cursor.ts';
import { pressOptionEnter } from './u.fixture.keyboard.ts';

const cursorPathSelector = `[${DataAttr.cursorPath}]`;

describe('KeyValue.UI: cursor entry', () => {
  DomMock.init({ beforeEach, afterEach });

  it('omits cursor boundaries when no cursor is supplied', async () => {
    using view = await TestReact.render(<KeyValue.UI items={[row('alpha')]} />);
    expect(view.container.querySelector(boundarySelector)).to.be.null;
  });

  for (const mode of ['static', 'reorder'] as const) {
    const reorder = mode === 'reorder' ? { onChange() {} } : undefined;

    it(`${mode}: Option-click enters → plain click retargets or refocuses`, async () => {
      const { Table, changes } = controlledCursor({ items: [row('alpha'), row('bravo')], reorder });
      using view = await TestReact.render(<Table />);
      const root = cursorRoot(view.container);
      const [alpha, bravo] = boundaries(root);
      act(() => DomMock.Mouse.click(alpha));
      act(() => DomMock.Mouse.click(alpha, { altKey: true, shiftKey: true }));
      expect(root.querySelector(currentSelector)).to.be.null;
      expect(changes).to.be.empty;

      act(() => DomMock.Mouse.click(alpha, { altKey: true }));
      expect(document.activeElement).to.equal(root);
      expect(currentBoundary(root)).to.equal(alpha);
      const entry = entryChange(changes[0]);
      expect(entry.entry).to.equal('option-click');
      expect(entry.target).to.eql(target('alpha'));
      expect(entry.next.current).to.eql(entry.target);
      expect(entry.command).to.eql({ name: 'cursor:set', payload: { target: entry.target } });

      act(() => root.blur());
      act(() => DomMock.Mouse.click(bravo));
      expect(document.activeElement).to.equal(root);
      expect(currentBoundary(root)).to.equal(bravo);
      const retarget = entryChange(changes[1]);
      expect(retarget.entry).to.equal('click');
      expect(retarget.previous).to.eql(entry.next);
      expect(retarget.target).to.eql(target('bravo'));
      expect(retarget.command).to.eql({ name: 'cursor:set', payload: { target: retarget.target } });

      act(() => root.blur());
      act(() => DomMock.Mouse.click(bravo));
      expect(document.activeElement).to.equal(root);
      expect(currentBoundary(root)).to.equal(bravo);
      expect(changes).to.have.length(2);
    });

    it(`${mode}: Option+Enter on the focused root → enter the first row`, async () => {
      const { Table, changes } = controlledCursor({ items: [row('alpha'), row('bravo')], reorder });
      using view = await TestReact.render(<Table />);
      const root = focusRoot(view.container);
      expect(root.tabIndex).to.equal(0);
      expect(pressOptionEnter(root).defaultPrevented).to.be.true;
      expect(document.activeElement).to.equal(root);
      expect(currentBoundary(root)).to.equal(firstBoundary(root));
      expect(changes).to.have.length(1);
      const change = entryChange(changes[0]);
      expect(change.entry).to.equal('option-enter');
      expect(change.target).to.eql(target('alpha'));
    });

    it(`${mode}: plain click entry requires unique, nonblank cursor IDs`, async () => {
      const changes: t.KeyValue.Cursor.Change[] = [];
      const items = [row('alpha'), { k: 'missing' }, row(' '), row('duplicate'), row('duplicate')];
      const cursor = {
        entry: 'click',
        onChange: (e) => changes.push(e),
      } satisfies t.KeyValue.Cursor.Props;
      // Reorder identity must not make an otherwise unaddressable row navigable.
      const ids = new Map<t.KeyValue.Item, string>(items.map((item, i) => [item, `drag:${i}`]));
      const drag: t.KeyValue.Reorder | undefined = reorder && {
        ...reorder,
        getItemId: (item) => ids.get(item),
      };
      using view = await TestReact.render(
        <KeyValue.UI items={items} cursor={cursor} reorder={drag} />,
      );
      const shells = boundaries(view.container);
      const targets = shells.map((el) => el.matches(cursorPathSelector));
      expect(targets).to.eql([true, false, false, false, false]);
      for (const shell of shells) act(() => DomMock.Mouse.click(shell));
      expect(changes.map((e) => entryChange(e).target.path)).to.eql([['alpha']]);
      expect(entryChange(changes[0]).entry).to.equal('click');
    });
  }

  it('focus requests the owning row → clicking its control does not request it again', async () => {
    const changes: t.KeyValue.Cursor.Change[] = [];
    const items = [row('alpha'), { ...row('bravo'), v: <button type='button'>toggle</button> }];
    using view = await TestReact.render(
      <KeyValue.UI
        items={items}
        cursor={{ model: { current: target('alpha') }, onChange: (e) => changes.push(e) }}
      />,
    );
    const button = within(view.container).getByRole('button');
    act(() => button.focus());
    expect(entryChange(changes[0]).entry).to.equal('focus');
    expect(changes[0].next.current).to.eql(target('bravo'));
    act(() => DomMock.Mouse.click(button));
    expect(changes).to.have.length(1);
    expect(document.activeElement).to.equal(button);
  });

  it('focus stops at the nearest table and item, even without an address', async () => {
    const changes: t.KeyValue.Cursor.Change[] = [];
    const cursor = { onChange: (e: t.KeyValue.Cursor.Change) => changes.push(e) };
    const control = <button type='button'>Action</button>;
    const child = [{ ...row('inner'), v: control }];
    const items: t.KeyValue.Item[] = [
      {
        id: 'a/b',
        kind: 'group',
        items: [
          { k: control },
          { id: ' ', k: control },
          { id: 'dup', k: control },
          row('dup'),
          { kind: 'title', id: '~heading', v: control },
          { id: 'actions', k: '', v: control },
        ],
      },
      { id: 'read', k: 'Read', v: <KeyValue.UI items={child} /> },
      { id: 'outer', k: 'Outer', v: <KeyValue.UI items={child} cursor={cursor} /> },
    ];
    using view = await TestReact.render(<KeyValue.UI items={items} cursor={cursor} />);
    const controls = view.container.querySelectorAll('button');
    expect(controls).to.have.length(7);
    for (const button of controls) act(() => button.focus());
    expect(changes.map((e) => entryChange(e).target.path)).to.eql([
      ['a/b', '~heading'],
      ['a/b', 'actions'],
      ['inner'],
    ]);
  });

  it('disabled table, cursor, entry or navigation → focus stays independent', async () => {
    const changes: t.KeyValue.Cursor.Change[] = [];
    const onChange = (e: t.KeyValue.Cursor.Change) => changes.push(e);
    const items = [{ id: 'action', k: <button type='button'>Action</button> }];
    using view = await TestReact.render(
      <>
        <KeyValue.UI items={items} enabled={false} cursor={{ onChange }} />
        <KeyValue.UI items={items} cursor={{ onChange, enabled: false }} />
        <KeyValue.UI items={items} cursor={{ onChange, entry: false }} />
        <KeyValue.UI items={items} cursor={{ onChange, navigation: false }} />
      </>,
    );
    const buttons = view.container.querySelectorAll('button');
    expect(buttons).to.have.length(4);
    for (const button of buttons) {
      act(() => button.focus());
      expect(document.activeElement).to.equal(button);
    }
    expect(changes).to.be.empty;
  });

  it('only a fresh Option+Enter on the focused root requests keyboard entry', async () => {
    const changes: t.KeyValue.Cursor.Change[] = [];
    const items = [{ id: 'a', k: <span tabIndex={-1}>Details</span> }];
    const cursor = { onChange: (e: t.KeyValue.Cursor.Change) => changes.push(e) };
    using view = await TestReact.render(<KeyValue.UI items={items} cursor={cursor} />);
    const root = cursorRoot(view.container);
    const control = within(root).getByText('Details');
    act(() => control.focus());
    expect(changes.map((e) => entryChange(e).entry)).to.eql(['focus']);
    expect(pressOptionEnter(control).defaultPrevented).to.be.false;
    act(() => root.focus());
    for (const init of [{ repeat: true }, { isComposing: true }]) {
      expect(pressOptionEnter(root, init).defaultPrevented).to.be.false;
    }
    expect(changes).to.have.length(1);
  });

  it('host shortcut yields to an input → from outside, enters through the hook ref', async () => {
    const changes: t.KeyValue.Cursor.Change[] = [];
    const items = [row('alpha'), row('bravo')];
    function Host() {
      const [model, setModel] = useState<t.KeyValue.Cursor.Model>({});
      const keyboard = KeyValue.Cursor.Keyboard.useEntry({
        items,
        cursor: {
          model,
          onChange(e) {
            changes.push(e);
            setModel(e.next);
          },
        },
      });
      return (
        <div ref={keyboard.ref}>
          <input aria-label='external input' />
          <KeyValue.UI items={items} cursor={{ model, onChange() {} }} />
        </div>
      );
    }
    using view = await TestReact.render(<Host />);
    const root = cursorRoot(view.container);
    const input = within(view.container).getByRole('textbox');
    act(() => input.focus());
    expect(pressOptionEnter(input).defaultPrevented).to.be.false;
    expect(document.activeElement).to.equal(input);
    expect(changes).to.be.empty;

    act(() => input.blur());
    expect(pressOptionEnter(document.body).defaultPrevented).to.be.true;
    expect(document.activeElement).to.equal(root);
    expect(currentBoundary(root)).to.equal(firstBoundary(root));
    expect(changes).to.have.length(1);
    const change = entryChange(changes[0]);
    expect(change.entry).to.equal('option-enter');
    expect(change.command).to.eql({ name: 'cursor:set', payload: { target: target('alpha') } });
  });

  it('returns and attaches a supplied host ref', async () => {
    const ref = createRef<HTMLDivElement>();
    function Host() {
      const keyboard = KeyValue.Cursor.Keyboard.useEntry({ ref });
      expect(keyboard.ref).to.equal(ref);
      return <div ref={keyboard.ref} />;
    }
    using view = await TestReact.render(<Host />);
    expect(ref.current).to.equal(view.container.firstElementChild);
  });

  it('disabled entry rejects both Option-click and Option+Enter', async () => {
    const changes: t.KeyValue.Cursor.Change[] = [];
    using view = await TestReact.render(
      <KeyValue.UI
        items={[row('alpha')]}
        cursor={{ entry: false, onChange: (e) => changes.push(e) }}
      />,
    );
    const root = focusRoot(view.container);
    expect(pressOptionEnter(root).defaultPrevented).to.be.false;
    act(() => DomMock.Mouse.click(firstBoundary(root), { altKey: true }));
    expect(changes).to.be.empty;
  });

  for (const mode of ['entry', 'retarget'] as const) {
    it(`${mode}: a child click belongs to the child, not its parent group`, async () => {
      const changes: t.KeyValue.Cursor.Change[] = [];
      const items: t.KeyValue.Item[] = [
        { id: 'group', kind: 'group', items: [row('child')] },
        row('sibling'),
      ];
      const cursor: t.KeyValue.Cursor.Props = {
        entry: mode === 'entry' ? 'click' : undefined,
        model: mode === 'retarget' ? { current: target('sibling') } : undefined,
        onChange: (e) => changes.push(e),
      };
      using view = await TestReact.render(<KeyValue.UI items={items} cursor={cursor} />);
      const group = firstBoundary(view.container);
      act(() => DomMock.Mouse.click(firstBoundary(group)));
      expect(changes).to.have.length(1);
      expect(entryChange(changes[0]).entry).to.equal('click');
      expect(changes[0].next.current).to.eql(target('group', 'child'));
      act(() => DomMock.Mouse.click(group));
      const paths = changes.map((e) => entryChange(e).target.path);
      expect(paths).to.eql([['group', 'child'], ['group']]);
    });
  }

  it('does not give a nested copy of a root row a target under an ID-less group', async () => {
    const changes: t.KeyValue.Cursor.Change[] = [];
    const shared = row('shared');
    const items: t.KeyValue.Item[] = [shared, { id: '', kind: 'group', items: [shared] }];
    using view = await TestReact.render(
      <KeyValue.UI items={items} cursor={{ entry: 'click', onChange: (e) => changes.push(e) }} />,
    );
    const [rootRow, group] = Array.from(cursorRoot(view.container).children);
    const nestedRow = group.querySelector(boundarySelector)!;
    expect(rootRow.matches(cursorPathSelector)).to.be.true;
    expect(nestedRow.matches(cursorPathSelector)).to.be.false;
    act(() => DomMock.Mouse.click(nestedRow));
    expect(changes).to.be.empty;
    act(() => DomMock.Mouse.click(rootRow));
    expect(changes.map((e) => entryChange(e).target.path)).to.eql([['shared']]);
  });

  for (const reorder of [false, true]) {
    it(`clicking inside an editor keeps its collapsed caret (reorder: ${reorder})`, async () => {
      const changes: t.KeyValue.Cursor.Change[] = [];
      const v = (
        <>
          <div contentEditable suppressContentEditableWarning>
            <span>Edit</span>
          </div>
          <div contentEditable='plaintext-only' suppressContentEditableWarning>
            <span>Plain</span>
          </div>
        </>
      );
      const cursor = {
        model: { current: target('edit') },
        onChange: (e: t.KeyValue.Cursor.Change) => changes.push(e),
      };
      using view = await TestReact.render(
        <KeyValue.UI
          items={[{ id: 'edit', k: 'Editor', v }, row('other')]}
          cursor={cursor}
          reorder={reorder ? { onChange() {} } : undefined}
        />,
      );
      const root = cursorRoot(view.container);
      const selection = document.getSelection()!;
      const editors = root.querySelectorAll<HTMLElement>('[contenteditable]');
      expect(editors).to.have.length(2);
      for (const editor of editors) {
        const span = editor.querySelector('span')!;
        act(() => editor.focus());
        selection.collapse(span.firstChild, 2);
        act(() => DomMock.Mouse.click(span));
        expect(document.activeElement).to.equal(editor);
        expect(selection.isCollapsed).to.be.true;
        expect(selection.anchorNode).to.equal(span.firstChild);
        expect(selection.anchorOffset).to.equal(2);
      }
      expect(changes).to.be.empty;
      act(() => DomMock.Mouse.click(boundaries(root)[1]));
      expect(changes.map((e) => e.next.current?.path)).to.eql([['other']]);
    });
  }

  it('does not steal clicks from interactive row descendants', async () => {
    const changes: t.KeyValue.Cursor.Change[] = [];
    const items = [{ ...row('alpha'), v: <button type='button'>toggle</button> }];
    using view = await TestReact.render(
      <KeyValue.UI items={items} cursor={{ entry: 'click', onChange: (e) => changes.push(e) }} />,
    );
    act(() => DomMock.Mouse.click(within(view.container).getByRole('button')));
    expect(changes).to.be.empty;
  });
});

function boundaries(container: HTMLElement) {
  return Array.from(container.querySelectorAll<HTMLElement>(boundarySelector));
}
