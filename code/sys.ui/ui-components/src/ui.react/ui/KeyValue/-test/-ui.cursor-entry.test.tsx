import React from 'react';

import {
  act,
  afterEach,
  beforeEach,
  describe,
  DomMock,
  expect,
  it,
  Schedule,
  type t,
  TestReact,
} from '../../../-test.ts';
import { keydown } from './u.fixture.keyboard.ts';
import { DataAttr } from '../common.ts';
import { KeyValue } from '../mod.ts';
import {
  boundarySelector,
  cursorRoot,
  entryChange,
  firstBoundary,
  row,
} from './u.fixture.cursor.ts';

const cursorPathSelector = `[${DataAttr.cursorPath}]`;

describe('KeyValue.UI: cursor entry', () => {
  DomMock.init({ beforeEach, afterEach });

  it('keeps the default KeyValue projection free of cursor entry markers', async () => {
    const res = await TestReact.render(<KeyValue.UI items={[row('alpha')]} />, { strict: false });
    expect(res.container.querySelectorAll(boundarySelector).length).to.eql(0);

    act(() => res.dispose());
    await Schedule.micro();
  });

  it('enters cursor mode from rows with option-click by default', async () => {
    const changes: t.KeyValue.Cursor.Change[] = [];
    const res = await TestReact.render(
      <KeyValue.UI items={[row('alpha')]} cursor={{ onChange: (e) => changes.push(e) }} />,
      { strict: false },
    );
    const shell = firstBoundary(res.container);

    DomMock.Mouse.click(shell);
    DomMock.Mouse.click(shell, { altKey: true, shiftKey: true });
    DomMock.Mouse.click(shell, { altKey: true });

    expect(changes.length).to.eql(1);
    const change = entryChange(changes[0]);
    expect(change.entry).to.eql('option-click');
    expect(change.target.path).to.eql(['alpha']);
    expect(change.next.current?.path).to.eql(['alpha']);
    expect(change.command).to.eql({ name: 'cursor:set', payload: { target: { path: ['alpha'] } } });

    act(() => res.dispose());
    await Schedule.micro();
  });

  it('retargets the cursor with plain click only after cursor mode exists', async () => {
    const changes: t.KeyValue.Cursor.Change[] = [];
    let current: t.KeyValue.Cursor.Target | undefined;

    const Probe: React.FC = () => {
      const [model, setModel] = React.useState<t.KeyValue.Cursor.Model>({});
      current = model.current;
      return (
        <KeyValue.UI
          items={[row('alpha'), row('bravo')]}
          cursor={{
            model,
            onChange: (e) => {
              changes.push(e);
              setModel(e.next);
            },
          }}
        />
      );
    };

    const res = await TestReact.render(<Probe />, { strict: false });
    const root = res.container.firstElementChild as HTMLElement;
    const [alpha, bravo] = boundaries(res.container);

    act(() => DomMock.Mouse.click(alpha));
    await Schedule.micro();
    expect(current).to.eql(undefined);
    expect(changes.length).to.eql(0);

    act(() => DomMock.Mouse.click(alpha, { altKey: true }));
    await Schedule.micro();
    expect(current).to.eql({ path: ['alpha'] });
    expect(document.activeElement).to.equal(root);
    expect(entryChange(changes[0]).entry).to.eql('option-click');

    act(() => root.blur());
    act(() => DomMock.Mouse.click(bravo));
    await Schedule.micro();
    expect(current).to.eql({ path: ['bravo'] });
    expect(document.activeElement).to.equal(root);
    expect(changes.length).to.eql(2);
    const retarget = entryChange(changes[1]);
    expect(retarget.entry).to.eql('click');
    expect(retarget.previous.current).to.eql({ path: ['alpha'] });
    expect(retarget.target).to.eql({ path: ['bravo'] });
    expect(retarget.command).to.eql({
      name: 'cursor:set',
      payload: { target: { path: ['bravo'] } },
    });

    act(() => root.blur());
    act(() => DomMock.Mouse.click(bravo));
    await Schedule.micro();
    expect(current).to.eql({ path: ['bravo'] });
    expect(document.activeElement).to.equal(root);
    expect(changes.length).to.eql(2);

    act(() => res.dispose());
    await Schedule.micro();
  });

  it('focus requests the owning row → clicking its control does not request it again', async () => {
    const changes: t.KeyValue.Cursor.Change[] = [];
    const res = await TestReact.render(
      <KeyValue.UI
        items={[row('alpha'), { ...row('bravo'), v: <button type='button'>toggle</button> }]}
        cursor={{
          model: { current: KeyValue.Cursor.target(['alpha']) },
          onChange: (e) => changes.push(e),
        }}
      />,
      { strict: false },
    );
    const button = res.container.querySelector('button') as HTMLButtonElement;

    act(() => button.focus());
    expect(entryChange(changes[0]).entry).to.equal('focus');
    expect(changes[0].next.current?.path).to.eql(['bravo']);
    act(() => DomMock.Mouse.click(button));

    expect(changes).to.have.length(1);
    expect(document.activeElement).to.equal(button);

    act(() => res.dispose());
    await Schedule.micro();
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
    for (const button of view.container.querySelectorAll('button')) {
      act(() => button.focus());
      expect(document.activeElement).to.equal(button);
    }
    expect(changes).to.be.empty;
  });

  it('retargets nested child boundaries without leaking plain click to the parent group', async () => {
    const changes: t.KeyValue.Cursor.Change[] = [];
    const items: t.KeyValue.Item[] = [
      { id: 'group', kind: 'group', items: [row('child')] },
      row('sibling'),
    ];
    const res = await TestReact.render(
      <KeyValue.UI
        items={items}
        cursor={{
          model: { current: KeyValue.Cursor.target(['sibling']) },
          onChange: (e) => changes.push(e),
        }}
      />,
      { strict: false },
    );
    const root = res.container.firstElementChild as HTMLElement;
    const groupShell = root.children.item(0) as HTMLElement;
    const childShell = groupShell.querySelector(boundarySelector) as HTMLElement;

    act(() => DomMock.Mouse.click(childShell));

    expect(changes.length).to.eql(1);
    expect(entryChange(changes[0]).entry).to.eql('click');
    expect(entryChange(changes[0]).target.path).to.eql(['group', 'child']);

    act(() => res.dispose());
    await Schedule.micro();
  });

  it('retargets with plain click after cursor entry in the reorder item shell path', async () => {
    const changes: t.KeyValue.Cursor.Change[] = [];
    let current: t.KeyValue.Cursor.Target | undefined;

    const Probe: React.FC = () => {
      const [model, setModel] = React.useState<t.KeyValue.Cursor.Model>({});
      current = model.current;
      return (
        <KeyValue.UI
          items={[row('alpha'), row('bravo')]}
          reorder={{ onChange: () => undefined }}
          cursor={{
            model,
            onChange: (e) => {
              changes.push(e);
              setModel(e.next);
            },
          }}
        />
      );
    };

    const res = await TestReact.render(<Probe />, { strict: false });
    const root = res.container.firstElementChild as HTMLElement;
    const [alpha, bravo] = boundaries(res.container);

    act(() => DomMock.Mouse.click(alpha, { altKey: true }));
    await Schedule.micro();
    expect(current).to.eql({ path: ['alpha'] });

    act(() => root.blur());
    act(() => DomMock.Mouse.click(bravo));
    await Schedule.micro();

    expect(current).to.eql({ path: ['bravo'] });
    expect(document.activeElement).to.equal(root);
    expect(changes.length).to.eql(2);
    expect(entryChange(changes[1]).entry).to.eql('click');
    expect(entryChange(changes[1]).target.path).to.eql(['bravo']);

    act(() => res.dispose());
    await Schedule.micro();
  });

  for (const mode of ['static', 'reorder'] as const) {
    it(`${mode}: Option+Enter on the focused root → enter the first row`, async () => {
      const changes: t.KeyValue.Cursor.Change[] = [];
      let current: t.KeyValue.Cursor.Target | undefined;

      const Probe: React.FC = () => {
        const [model, setModel] = React.useState<t.KeyValue.Cursor.Model>({});
        current = model.current;
        return (
          <KeyValue.UI
            items={[row('alpha'), row('bravo')]}
            cursor={{
              model,
              onChange: (e) => {
                changes.push(e);
                setModel(e.next);
              },
            }}
            reorder={mode === 'reorder' ? { onChange() {} } : undefined}
          />
        );
      };

      using res = await TestReact.render(<Probe />, { strict: false });
      const root = cursorRoot(res.container);
      expect(root.tabIndex).to.eql(0);
      act(() => root.focus());
      const event = keydown(root, 'Enter', { altKey: true });
      await Schedule.micro();

      expect(event.defaultPrevented).to.eql(true);
      expect(document.activeElement).to.equal(root);
      expect(current).to.eql({ path: ['alpha'] });
      expect(changes.length).to.eql(1);
      const change = entryChange(changes[0]);
      expect(change.entry).to.eql('option-enter');
      expect(change.target).to.eql({ path: ['alpha'] });
    });
  }

  it('only a fresh Option+Enter on the focused root requests keyboard entry', async () => {
    const changes: t.KeyValue.Cursor.Change[] = [];
    const items = [{ id: 'a', k: <span tabIndex={-1}>Details</span> }];
    const cursor = { onChange: (e: t.KeyValue.Cursor.Change) => changes.push(e) };
    using view = await TestReact.render(<KeyValue.UI items={items} cursor={cursor} />);
    const root = cursorRoot(view.container);
    const control = root.querySelector<HTMLElement>('[tabindex="-1"]')!;
    act(() => control.focus());
    expect(changes.map((e) => entryChange(e).entry)).to.eql(['focus']);
    expect(keydown(control, 'Enter', { altKey: true }).defaultPrevented).to.be.false;
    act(() => root.focus());
    for (const init of [{ repeat: true }, { isComposing: true }]) {
      expect(keydown(root, 'Enter', { altKey: true, ...init }).defaultPrevented).to.be.false;
    }
    expect(changes).to.have.length(1);
  });

  it('enters cursor mode from a host keyboard shortcut with the hook-returned ref', async () => {
    const changes: t.KeyValue.Cursor.Change[] = [];
    let current: t.KeyValue.Cursor.Target | undefined;

    const Probe: React.FC = () => {
      const [model, setModel] = React.useState<t.KeyValue.Cursor.Model>({});
      const items = [row('alpha'), row('bravo')];
      current = model.current;
      const keyboardEntry = KeyValue.Cursor.Keyboard.useEntry({
        items,
        cursor: {
          model,
          onChange: (e) => {
            changes.push(e);
            setModel(e.next);
          },
        },
      });

      return (
        <div ref={keyboardEntry.ref}>
          <KeyValue.UI items={items} cursor={{ model, onChange: keyboardEntryNoop }} />
        </div>
      );
    };

    const res = await TestReact.render(<Probe />, { strict: false });
    const root = cursorRoot(res.container);
    const event = DomMock.Keyboard.keydownEvent('Enter', { altKey: true, cancelable: true });

    act(() => DomMock.Keyboard.fire(event));
    await Schedule.micro();

    expect(event.defaultPrevented).to.eql(true);
    expect(document.activeElement).to.equal(root);
    expect(current).to.eql({ path: ['alpha'] });
    expect(changes.length).to.eql(1);
    const change = entryChange(changes[0]);
    expect(change.entry).to.eql('option-enter');
    expect(change.command).to.eql({ name: 'cursor:set', payload: { target: { path: ['alpha'] } } });
    releaseGlobalEnter();
    act(() => root.blur());

    act(() => res.dispose());
    await Schedule.micro();
  });

  it('returns and attaches a supplied host ref', async () => {
    const suppliedRef = React.createRef<HTMLDivElement>();
    let returnedRef: React.RefObject<HTMLDivElement | null> | undefined;

    const Probe: React.FC = () => {
      const keyboardEntry = KeyValue.Cursor.Keyboard.useEntry({ ref: suppliedRef });
      returnedRef = keyboardEntry.ref;
      return <div ref={keyboardEntry.ref} />;
    };

    const res = await TestReact.render(<Probe />, { strict: false });

    expect(returnedRef).to.equal(suppliedRef);
    expect(suppliedRef.current).to.not.eql(null);

    act(() => res.dispose());
    await Schedule.micro();
  });

  it('does not steal host keyboard entry from an active interactive element', async () => {
    const changes: t.KeyValue.Cursor.Change[] = [];

    const Probe: React.FC = () => {
      const [model, setModel] = React.useState<t.KeyValue.Cursor.Model>({});
      const items = [row('alpha')];
      const keyboardEntry = KeyValue.Cursor.Keyboard.useEntry({
        items,
        cursor: {
          model,
          onChange: (e) => {
            changes.push(e);
            setModel(e.next);
          },
        },
      });

      return (
        <div ref={keyboardEntry.ref}>
          <input aria-label='external input' />
          <KeyValue.UI items={items} cursor={{ model, onChange: keyboardEntryNoop }} />
        </div>
      );
    };

    const res = await TestReact.render(<Probe />, { strict: false });
    const input = res.container.querySelector('input') as HTMLInputElement;
    act(() => input.focus());

    const event = DomMock.Keyboard.keydownEvent('Enter', {
      altKey: true,
      bubbles: true,
      cancelable: true,
    });
    act(() => input.dispatchEvent(event));
    await Schedule.micro();

    expect(event.defaultPrevented).to.eql(false);
    expect(document.activeElement).to.equal(input);
    expect(changes.length).to.eql(0);
    releaseGlobalEnter(input);

    act(() => res.dispose());
    await Schedule.micro();
  });

  it('does not enter cursor mode from keyboard when row entry is disabled', async () => {
    const changes: t.KeyValue.Cursor.Change[] = [];
    const res = await TestReact.render(
      <KeyValue.UI
        items={[row('alpha')]}
        cursor={{ entry: false, onChange: (e) => changes.push(e) }}
      />,
      { strict: false },
    );
    const root = res.container.firstElementChild as HTMLElement;
    act(() => root.focus());

    const event = keydown(root, 'Enter', { altKey: true });

    expect(event.defaultPrevented).to.eql(false);
    expect(changes.length).to.eql(0);

    act(() => res.dispose());
    await Schedule.micro();
  });

  it('can enter cursor mode from a plain click when configured', async () => {
    const changes: t.KeyValue.Cursor.Change[] = [];
    const res = await TestReact.render(
      <KeyValue.UI
        items={[row('alpha')]}
        cursor={{ entry: 'click', onChange: (e) => changes.push(e) }}
      />,
      { strict: false },
    );

    DomMock.Mouse.click(firstBoundary(res.container));

    expect(changes.length).to.eql(1);
    const change = entryChange(changes[0]);
    expect(change.entry).to.eql('click');
    expect(change.target.path).to.eql(['alpha']);

    act(() => res.dispose());
    await Schedule.micro();
  });

  it('does not enter cursor mode when row entry is disabled', async () => {
    const changes: t.KeyValue.Cursor.Change[] = [];
    const res = await TestReact.render(
      <KeyValue.UI
        items={[row('alpha')]}
        cursor={{ entry: false, onChange: (e) => changes.push(e) }}
      />,
      { strict: false },
    );

    DomMock.Mouse.click(firstBoundary(res.container), { altKey: true });

    expect(changes.length).to.eql(0);

    act(() => res.dispose());
    await Schedule.micro();
  });

  for (const mode of ['static', 'reorder'] as const) {
    it(`uses only unique, nonblank item IDs as cursor targets in ${mode} mode`, async () => {
      const changes: t.KeyValue.Cursor.Change[] = [];
      const items: t.KeyValue.Item[] = [
        row('alpha'),
        { k: 'missing' },
        row(' '),
        row('duplicate'),
        row('duplicate'),
      ];
      const reorder: t.KeyValue.Reorder = {
        getItemId: (_item, index) => `drag:${index}`,
        onChange: () => undefined,
      };
      const res = await TestReact.render(
        <KeyValue.UI
          items={items}
          reorder={mode === 'reorder' ? reorder : undefined}
          cursor={{ entry: 'click', onChange: (e) => changes.push(e) }}
        />,
        { strict: false },
      );
      const shells = boundaries(res.container);
      const targets = shells.map((el) => el.matches(cursorPathSelector));
      expect(targets).to.eql([true, false, false, false, false]);

      shells.forEach((el) => DomMock.Mouse.click(el));
      expect(changes.map((e) => entryChange(e).target.path)).to.eql([['alpha']]);

      act(() => res.dispose());
      await Schedule.micro();
    });
  }

  it('places the cursor on nested child boundaries without leaking the click to the parent group', async () => {
    const changes: t.KeyValue.Cursor.Change[] = [];
    const items: t.KeyValue.Item[] = [
      { id: 'group', kind: 'group', items: [row('child')] },
    ];
    const res = await TestReact.render(
      <KeyValue.UI items={items} cursor={{ entry: 'click', onChange: (e) => changes.push(e) }} />,
      { strict: false },
    );
    const root = res.container.firstElementChild as HTMLElement;
    const groupShell = root.children.item(0) as HTMLElement;
    const childShell = groupShell.querySelector(boundarySelector) as HTMLElement;

    DomMock.Mouse.click(childShell);
    DomMock.Mouse.click(groupShell);

    expect(changes.map((e) => entryChange(e).target.path)).to.eql([['group', 'child'], ['group']]);

    act(() => res.dispose());
    await Schedule.micro();
  });

  it('does not give a nested copy of a root row a target under an ID-less group', async () => {
    const changes: t.KeyValue.Cursor.Change[] = [];
    const shared = row('shared');
    const items: t.KeyValue.Item[] = [shared, { id: '', kind: 'group', items: [shared] }];
    const res = await TestReact.render(
      <KeyValue.UI items={items} cursor={{ entry: 'click', onChange: (e) => changes.push(e) }} />,
      { strict: false },
    );
    const root = res.container.firstElementChild as HTMLElement;
    const [rootRow, group] = Array.from(root.children);
    const nestedRow = group.querySelector(boundarySelector) as HTMLElement;
    expect(rootRow.matches(cursorPathSelector)).to.eql(true);
    expect(nestedRow.matches(cursorPathSelector)).to.eql(false);

    DomMock.Mouse.click(nestedRow);
    DomMock.Mouse.click(rootRow);
    expect(changes.map((e) => entryChange(e).target.path)).to.eql([['shared']]);

    act(() => res.dispose());
    await Schedule.micro();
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
        model: { current: KeyValue.Cursor.target(['edit']) },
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
    const items: t.KeyValue.Item[] = [
      { id: 'alpha', k: 'alpha', v: <button type='button'>toggle</button> },
    ];
    const res = await TestReact.render(
      <KeyValue.UI items={items} cursor={{ entry: 'click', onChange: (e) => changes.push(e) }} />,
      { strict: false },
    );
    const button = res.container.querySelector('button') as HTMLButtonElement;

    DomMock.Mouse.click(button);

    expect(changes.length).to.eql(0);

    act(() => res.dispose());
    await Schedule.micro();
  });

  it('supports cursor entry in the reorder item shell path', async () => {
    const changes: t.KeyValue.Cursor.Change[] = [];
    const res = await TestReact.render(
      <KeyValue.UI
        items={[row('alpha'), row('bravo')]}
        reorder={{ onChange: () => undefined }}
        cursor={{ entry: 'click', onChange: (e) => changes.push(e) }}
      />,
      { strict: false },
    );

    DomMock.Mouse.click(firstBoundary(res.container));

    expect(changes.length).to.eql(1);
    expect(entryChange(changes[0]).target.path).to.eql(['alpha']);

    act(() => res.dispose());
    await Schedule.micro();
  });
});

/**
 * Helpers:
 */

function keyboardEntryNoop(_e: t.KeyValue.Cursor.Change) {
}

function releaseGlobalEnter(target?: EventTarget) {
  const event = DomMock.Keyboard.keyupEvent('Enter', { bubbles: true, cancelable: true });
  act(() => (target ? target.dispatchEvent(event) : DomMock.Keyboard.fire(event)));
}

function boundaries(container: HTMLElement) {
  return Array.from(container.querySelectorAll(boundarySelector)) as HTMLElement[];
}
