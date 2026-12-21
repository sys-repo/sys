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
import { Buttons, type t } from '../common.ts';
import { KeyValue } from '../mod.ts';
import { cursorRootSelector, focusRoot, row, target } from './u.fixture.cursor.ts';
import { commandKey, keydown, nonCommandKey } from './u.fixture.keyboard.ts';

function pressCopy(el: HTMLElement, init?: KeyboardEventInit) {
  return keydown(el, 'c', { ...commandKey(), ...init });
}

function copyRow(
  id: string,
  onCopy: t.CopyButton.OnCopy,
  status?: t.CopyButton.Status,
): t.KeyValue.Item.Row {
  return { ...row(id), copy: { 'aria-label': `Copy ${id}`, onCopy, status } };
}

describe('KeyValue Copy shortcut', () => {
  DomMock.init({ beforeAll, afterAll });

  it('the shortcut keeps root focus and shares a pending write with the icon', async () => {
    const write = Promise.withResolvers<void>();
    let activations = 0;
    let writes = 0;
    let otherWrites = 0;
    let changes = 0;
    const cursor = {
      model: { current: target('group', 'sample') },
      onChange: () => changes++,
    };
    function Fixture() {
      const { activate, status } = Buttons.Copy.useAction(() => {
        writes++;
        return write.promise;
      });
      const onCopy = () => {
        activations++;
        return activate();
      };
      const item = copyRow('sample', onCopy, status);
      const other = copyRow('sample', () => {
        otherWrites++;
        return Promise.resolve();
      });
      return (
        <>
          <KeyValue.UI items={[{ kind: 'group', id: 'group', items: [item] }]} cursor={cursor} />
          <KeyValue.UI items={[{ kind: 'group', id: 'group', items: [other] }]} cursor={cursor} />
        </>
      );
    }
    using view = await TestReact.render(<Fixture />);
    const [root, second] = view.container.querySelectorAll<HTMLElement>(cursorRootSelector);
    const ui = within(root);
    const status = ui.getByRole('status');
    act(() => root.focus());

    expect(pressCopy(second).defaultPrevented).to.be.false;
    expect(pressCopy(root).defaultPrevented).to.be.true;
    expect([activations, writes]).to.eql([1, 1]);
    expect(root.ownerDocument.activeElement).to.equal(root);

    expect(pressCopy(root, { repeat: true }).defaultPrevented).to.be.true;
    expect(activations).to.eql(1);
    await act(() => ui.getByRole('button', { name: 'Copy sample' }).click());
    expect([activations, writes, otherWrites, changes]).to.eql([2, 1, 0, 0]);
    expect(status.textContent).to.eql('');
    await act(() => write.resolve());
    expect(status.textContent).to.eql('Copied');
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
    const onCopy = () => {
      copies++;
      return Promise.resolve();
    };
    const items: t.KeyValue.Item[] = [
      { ...copyRow('sample', onCopy), v: 'Sample text', userSelect: 'text' },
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
