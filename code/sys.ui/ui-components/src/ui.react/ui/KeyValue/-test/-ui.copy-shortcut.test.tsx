import { useState } from 'react';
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
import { Schedule, type t } from '../common.ts';
import { KeyValue } from '../mod.ts';
import { cursorRootSelector, focusRoot, row, target } from './u.fixture.cursor.ts';
import { commandKey, keydown, nonCommandKey } from './u.fixture.keyboard.ts';

function pressCopy(el: HTMLElement, init?: KeyboardEventInit) {
  return keydown(el, 'c', { ...commandKey(), ...init });
}

function copyRow(id: string, write: t.CopyButton.OnCopy): t.KeyValue.Item.Row {
  return { ...row(id), copy: { label: `Copy ${id}`, write } };
}

describe('KeyValue Copy shortcut', () => {
  DomMock.init({ beforeAll, afterAll });

  for (const first of ['shortcut', 'icon']) {
    it(`${first} first → join across redraw, then retry with the latest writer`, async () => {
      const pending = Promise.withResolvers<void>();
      const writes: number[] = [];
      let refresh!: () => void;
      function Table() {
        const [version, setVersion] = useState(1);
        refresh = () => setVersion(2);
        const item = copyRow('sample', () => {
          writes.push(version);
          return version === 1 ? pending.promise : Promise.resolve();
        });
        const cursor = { model: { current: target('sample') }, onChange() {} };
        return <KeyValue.UI items={[item]} cursor={cursor} />;
      }
      using view = await TestReact.render(<Table />);
      const root = focusRoot(view.container);
      const ui = within(root);
      const status = ui.getByRole('status');
      const icon = () => act(() => DomMock.Mouse.activate(ui.getByRole('button')));
      const shortcut = () => expect(pressCopy(root).defaultPrevented).to.be.true;
      if (first === 'shortcut') shortcut();
      else icon();
      expect(writes).to.eql([1]);
      act(refresh);
      if (first === 'shortcut') icon();
      else shortcut();
      expect(writes).to.eql([1]);
      expect(status.textContent).to.eql('');
      await act(() => pending.reject(new Error('Refused')));
      expect(status.textContent).to.eql('Copy failed');
      expect(pressCopy(root, { repeat: true }).defaultPrevented).to.be.true;
      expect(writes).to.eql([1]);
      shortcut();
      await act(() => Schedule.micro());
      expect(writes).to.eql([1, 2]);
      expect(status.textContent).to.eql('Copied');
      expect(document.activeElement).to.equal(root);
    });
  }

  it('shared model → only the focused root and adopted group path supply an action', async () => {
    const writes: string[] = [];
    const requests: t.KeyValue.Cursor.Change[] = [];
    const group = (id: string, name: string): t.KeyValue.Item.Group => ({
      kind: 'group',
      id,
      items: [copyRow('same', () => {
        writes.push(name);
        return Promise.resolve();
      })],
    });
    let adopt!: (id: string) => void;
    function Tables() {
      const [id, setId] = useState('a');
      adopt = setId;
      const cursor: t.KeyValue.Cursor.Props = {
        model: { current: target(id, 'same') },
        onChange: (e) => requests.push(e),
      };
      const nested = <KeyValue.UI items={[group('a', 'nested')]} cursor={cursor} />;
      const items = [group('a', 'first'), group('b', 'second'), { k: 'child', v: nested }];
      return <KeyValue.UI items={items} cursor={cursor} />;
    }
    using view = await TestReact.render(<Tables />);
    const root = focusRoot(view.container);
    const nested = root.querySelector<HTMLElement>(cursorRootSelector)!;
    expect(pressCopy(nested).defaultPrevented).to.be.false;
    await act(() => within(root).getAllByRole('button')[1].click());
    expect(requests).to.be.empty;
    keydown(root, 'Escape'); // Host declines the requested exit.
    expect(requests[0].next.current).to.eql(target('a'));
    expect(pressCopy(root).defaultPrevented).to.be.true;
    act(() => nested.focus());
    expect(pressCopy(nested).defaultPrevented).to.be.true;
    await act(() => Schedule.micro());
    expect(writes).to.eql(['second', 'first', 'nested']);
    act(() => adopt('b'));
    expect(pressCopy(nested).defaultPrevented).to.be.false;
    act(() => root.focus());
    expect(pressCopy(root).defaultPrevented).to.be.true;
    await act(() => Schedule.micro());
    expect(writes).to.eql(['second', 'first', 'nested', 'second']);
    act(() => adopt('gone'));
    expect(pressCopy(root).defaultPrevented).to.be.false;
  });

  it('leaves other shortcuts, composition, handled events and descendants alone', async () => {
    let copies = 0;
    const item = copyRow('sample', () => {
      copies++;
      return Promise.resolve();
    });
    const cursor = { model: { current: target('sample') }, onChange() {} };
    using view = await TestReact.render(
      <KeyValue.UI
        cursor={cursor}
        items={[
          item,
          { k: 'Editor', v: <input aria-label='Draft' /> },
          { k: 'Nested', v: <KeyValue.UI items={[row('other')]} cursor={cursor} /> },
        ]}
      />,
    );
    const root = focusRoot(view.container);
    expect(keydown(root, 'c', nonCommandKey()).defaultPrevented).to.be.false;
    expect(keydown(root, 'x', commandKey()).defaultPrevented).to.be.false;
    expect(pressCopy(root, { altKey: true }).defaultPrevented).to.be.false;
    expect(pressCopy(root, { shiftKey: true }).defaultPrevented).to.be.false;
    expect(pressCopy(root, { ctrlKey: true, metaKey: true }).defaultPrevented).to.be.false;
    expect(pressCopy(root, { isComposing: true }).defaultPrevented).to.be.false;
    root.addEventListener('keydown', (e) => e.preventDefault(), { once: true });
    pressCopy(root);

    const editor = within(root).getByRole<HTMLElement>('textbox');
    expect(pressCopy(editor).defaultPrevented).to.be.false;
    act(() => editor.focus());
    expect(pressCopy(editor).defaultPrevented).to.be.false;
    const nested = focusRoot(root);
    expect(pressCopy(nested).defaultPrevented).to.be.false;
    expect(copies).to.eql(0);

    act(() => root.focus());
    expect(keydown(root, 'C', commandKey()).defaultPrevented).to.be.true;
    expect(copies).to.eql(1);
  });

  it('does not claim a disabled, stale, ambiguous, or non-copyable target', async () => {
    let copies = 0;
    const item = copyRow('sample', () => {
      copies++;
      return Promise.resolve();
    });
    const cases = [
      { items: [item], current: target('sample'), enabled: false },
      { items: [item], current: target('missing') },
      { items: [item], current: { path: ['sample'], part: 'key' as const } },
      { items: [item, item], current: target('sample') },
      { items: [item, row('plain')], current: target('plain') },
    ];
    for (const { items, current, enabled } of cases) {
      const cursor = { model: { current }, onChange() {} };
      using view = await TestReact.render(
        <KeyValue.UI items={items} cursor={cursor} enabled={enabled} />,
      );
      expect(pressCopy(focusRoot(view.container)).defaultPrevented).to.be.false;
    }
    expect(copies).to.eql(0);
  });

  it('a range takes precedence over Copy but only protects intersecting rows from clicks', async () => {
    let copies = 0;
    const changes: t.KeyValue.Cursor.Change[] = [];
    const write = () => {
      copies++;
      return Promise.resolve();
    };
    const items: t.KeyValue.Item[] = [
      { ...copyRow('sample', write), v: 'Sample text', userSelect: 'text' },
      { ...row('other'), v: 'Other text', userSelect: 'text' },
    ];
    const cursor: t.KeyValue.Cursor.Props = {
      model: { current: target('sample') },
      onChange: (e) => changes.push(e),
    };
    using view = await TestReact.render(
      <>
        <span tabIndex={-1}>Outside text</span>
        <KeyValue.UI items={items} cursor={cursor} reorder={{ onChange() {} }} />
      </>,
    );
    const root = focusRoot(view.container);
    const ui = within(view.container);
    const outside = ui.getByText('Outside text');
    const start = ui.getByText('Sample text');
    const end = ui.getByText('Other text');
    const selection = root.ownerDocument.getSelection()!;

    // Seed ranges here. Creating one by dragging is a separate browser check.
    selection.setBaseAndExtent(start.firstChild!, 0, end.firstChild!, 5);
    const text = selection.toString();
    expect(text).to.include('Sample text');
    expect(text).to.include('Other');
    expect(pressCopy(root).defaultPrevented).to.be.false;
    act(() => outside.focus());
    act(() => end.click());
    expect(root.ownerDocument.activeElement).to.equal(outside);
    expect(selection.toString()).to.eql(text);
    expect(changes).to.be.empty;

    act(() => root.focus());
    selection.setBaseAndExtent(outside.firstChild!, 0, outside.firstChild!, 7);
    expect(pressCopy(root).defaultPrevented).to.be.false;
    expect(copies).to.eql(0);
    act(() => end.click());
    expect(changes.map((e) => e.next.current)).to.eql([target('other')]);
    selection.removeAllRanges();
    expect(pressCopy(root).defaultPrevented).to.be.true;
    expect(copies).to.eql(1);
  });
});
