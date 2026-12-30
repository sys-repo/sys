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
import { touch } from '../../Button/-test/u.fixture.ts';
import { currentBoundary, row, target } from './u.fixture.cursor.ts';
import { pointer } from './u.fixture.reorder.ts';

const noWrite = () => Promise.resolve();

function mousePress(el: HTMLElement) {
  const event = pointer('pointerdown', el);
  pointer('pointerup', el);
  return event;
}

describe('KeyValue row layout and Copy', () => {
  DomMock.init({ beforeAll, afterAll });

  for (const kind of ['table', 'spaced'] as const) {
    it(`${kind}: Copy owns its press in a gutter outside the value`, async () => {
      const url = 'https://example.com/sample/document';
      const label = 'Copy document';
      const changes: t.KeyValue.Cursor.Change[] = [];
      let copies = 0;
      function write() {
        copies++;
        return Promise.resolve();
      }
      const items = [row('state'), {
        id: 'document',
        k: 'Document',
        v: 'Sample document',
        href: url,
        copy: { label, write },
      }];
      using view = await TestReact.render(
        <KeyValue.UI
          items={items}
          layout={{ kind }}
          reorder={{ onChange() {} }}
          cursor={{ model: { current: target('state') }, onChange: (e) => changes.push(e) }}
        />,
      );
      const ui = within(view.container);
      const copy = ui.getByRole('button', { name: label });
      const link = ui.getByRole('link', { name: 'Sample document' });
      expect(link.getAttribute('href')).to.eql(url);
      expect(link.contains(copy)).to.be.false;
      expect(copy.tabIndex).to.eql(-1);

      const win = copy.ownerDocument.defaultView!;
      // The hidden paint box must cover the gutter, not just the zero-size grid slot.
      const gutter = win.getComputedStyle(copy.parentElement!);
      expect(gutter.opacity).to.eql('0');
      expect(gutter.position).to.eql('absolute');
      expect(gutter.insetInlineStart).to.eql('100%');
      expect(gutter.inlineSize).to.eql('20px');

      await act(() => {
        DomMock.Mouse.activate(copy);
        copy.dispatchEvent(new win.MouseEvent('click', { bubbles: true, detail: 1 }));
      });
      expect(copies).to.eql(1);
      expect(changes).to.eql([]);

      touch(copy, 'touchstart');
      touch(copy, 'touchend');
      await act(() => Schedule.micro());
      expect(document.activeElement).to.equal(copy);
      expect(copies).to.eql(2);
      expect(changes).to.eql([]);

      act(() => link.focus());
      expect(document.activeElement).to.equal(link);
      expect(changes.map((e) => e.next.current)).to.eql([target('document')]);
    });
  }

  it('spaced keys size to their content within the track', async () => {
    using view = await TestReact.render(
      <KeyValue.UI layout={{ kind: 'spaced' }} items={[{ k: 'Name', v: 'Sample' }]} />,
    );
    const key = within(view.container).getByText('Name');
    // Check the sizing rule; the DOM mock does not calculate mounted widths.
    const style = key.ownerDocument.defaultView!.getComputedStyle(key);
    expect(style.justifySelf).to.eql('start');
    expect(style.maxWidth).to.eql('100%');
  });

  it('reorder leaves pointer events on Copy and editable values available to the host', async () => {
    const hostPresses: EventTarget[] = [];
    let draftPresses = 0;
    const v = <input aria-label='Draft' onPointerDown={() => draftPresses++} />;
    const items: t.KeyValue.Item[] = [
      { ...row('draft'), userSelect: 'text', v },
      { ...row('sample'), copy: { label: 'Copy sample', write: noWrite } },
    ];
    using view = await TestReact.render(
      <div onPointerDown={(e) => hostPresses.push(e.target)}>
        <KeyValue.UI items={items} reorder={{ onChange() {} }} />
      </div>,
    );
    const ui = within(view.container);
    const input = ui.getByRole('textbox');
    const copy = ui.getByRole('button', { name: 'Copy sample' });
    expect(mousePress(input).defaultPrevented).to.be.false;
    expect(mousePress(copy).defaultPrevented).to.be.false;
    expect(draftPresses).to.eql(1);
    expect(hostPresses).to.eql([input, copy]);
  });

  it('reorder claims mouse presses only outside selectable cells and controls', async () => {
    const items: t.KeyValue.Item[] = [
      { id: 'document', k: 'Document', v: 'Sample link', href: 'https://example.com' },
      { id: 'reference', k: 'Reference', v: 'Sample text', userSelect: 'text' },
      { id: 'code', k: 'Code', v: 'Entire code', userSelect: 'all' },
      { id: 'custom', k: 'Custom', v: <span tabIndex={-1}>Details</span> },
    ];
    const reorder = { onChange() {} };
    using view = await TestReact.render(<KeyValue.UI items={items} reorder={reorder} />);
    const ui = within(view.container);
    expect(mousePress(ui.getByText('Sample text')).defaultPrevented).to.be.false;
    expect(mousePress(ui.getByText('Entire code')).defaultPrevented).to.be.false;
    expect(mousePress(ui.getByRole('link')).defaultPrevented).to.be.false;
    expect(mousePress(ui.getByText('Details')).defaultPrevented).to.be.false;
    expect(mousePress(ui.getByText('Document')).defaultPrevented).to.be.true;

    using keys = await TestReact.render(
      <KeyValue.UI items={items} reorder={reorder} keySelectable />,
    );
    expect(mousePress(within(keys.container).getByText('Document')).defaultPrevented).to.be.false;

    // A read-only table is not a drag handle for its enclosing row.
    const details = <KeyValue.UI items={[{ k: 'Details' }]} />;
    using outer = await TestReact.render(
      <KeyValue.UI items={[{ id: 'outer', k: 'Outer', v: details }]} reorder={reorder} />,
    );
    expect(mousePress(within(outer.container).getByText('Details')).defaultPrevented).to.be.false;

    // A selectable host value must not veto reorder inside a nested KeyValue.
    const inner = <KeyValue.UI items={items} reorder={reorder} />;
    using nested = await TestReact.render(
      <KeyValue.UI items={[{ k: 'Outer', v: inner, userSelect: 'text' }]} />,
    );
    const child = within(nested.container);
    expect(mousePress(child.getByText('Document')).defaultPrevented).to.be.true;
    expect(mousePress(child.getByText('Sample text')).defaultPrevented).to.be.false;
  });

  it('opt in → opt out leaves the value focused and preserves its draft', async () => {
    let setCopy!: (show: boolean) => void;
    function Editor() {
      const [show, setShow] = useState(false);
      setCopy = setShow;
      const copy = show ? { label: 'Copy draft', write: noWrite } : undefined;
      const v = <input aria-label='Draft' defaultValue='original' />;
      return <KeyValue.UI items={[{ id: 'editor', k: 'Editor', v, copy }]} />;
    }
    using view = await TestReact.render(<Editor />);
    const ui = within(view.container);
    const input = ui.getByRole<HTMLInputElement>('textbox', { name: 'Draft' });
    act(() => input.focus());
    input.value = 'edited draft';
    expect(ui.queryByRole('button')).to.equal(null);

    for (const show of [true, false]) {
      await act(() => {
        setCopy(show);
        return Schedule.micro();
      });
      const draft = ui.getByRole<HTMLInputElement>('textbox', { name: 'Draft' });
      expect(draft.value).to.eql('edited draft');
      expect(draft.ownerDocument.activeElement).to.equal(draft);
      expect(ui.queryAllByRole('button', { name: 'Copy draft' })).to.have.length(show ? 1 : 0);
    }
  });

  it('Tab skips ID-less row Copy, but only disabling KeyValue blocks activation', async () => {
    let writes = 0;
    function write() {
      writes++;
      return Promise.resolve();
    }
    const items = [{ k: 'Reference', copy: { label: 'Copy reference', write } }];
    using on = await TestReact.render(<KeyValue.UI items={items} />);
    using off = await TestReact.render(<KeyValue.UI items={items} enabled={false} />);
    const available = within(on.container).getByRole<HTMLElement>('button');
    const disabled = within(off.container).getByRole<HTMLElement>('button');
    expect([available.tabIndex, disabled.tabIndex]).to.eql([-1, -1]);
    await act(() => available.click());
    expect(writes).to.eql(1);
    await act(() => disabled.click());
    expect(writes).to.eql(1);
  });

  it('projection toggles and fallback → keep the current editor and its pending Copy', async () => {
    const pending = Promise.withResolvers<void>();
    let writes = 0;
    const write = () => {
      writes++;
      return pending.promise;
    };
    const copy = { label: 'Copy draft', write };
    const draftRow = { id: 'draft', k: 'Draft', v: <input defaultValue='original' />, copy };
    const cursor = { model: { current: target('draft') }, onChange() {} };
    let update!: (animation: boolean, ...siblings: t.KeyValue.Item[]) => void;
    function Table() {
      const [props, setProps] = useState<t.KeyValue.Props>({ items: [draftRow] });
      update = (animation, ...siblings) => setProps({ animation, items: [...siblings, draftRow] });
      return <KeyValue.UI {...props} cursor={cursor} />;
    }
    using view = await TestReact.render(<Table />);
    const editor = () => within(currentBoundary(view.container));
    const button = editor().getByRole('button');
    const draft = editor().getByRole<HTMLInputElement>('textbox');
    act(() => draft.focus());
    draft.value = 'edited';
    act(() => button.click());
    function check(animation: boolean, ...siblings: t.KeyValue.Item[]) {
      act(() => update(animation, ...siblings));
      const current = editor().getByRole('button');
      act(() => current.click());
      expect(writes).to.eql(1);
      expect(current).to.equal(button);
      expect(editor().getByRole('textbox')).to.equal(draft);
      expect(document.activeElement).to.equal(draft);
      expect(draft.value).to.eql('edited');
    }
    check(true);
    check(true, { k: 'Anonymous' });
    check(true);
    check(true, row('a'), row('a'));
    check(true);
    check(false);
    await act(() => pending.resolve());
    expect(editor().getByRole('status').textContent).to.eql('Copied');
  });

  for (const mode of ['static', 'projection', 'reorder']) {
    it(`${mode} → identical rows move with independent attempts and settle locally`, async () => {
      const a = { id: 'a' }, b = { id: 'b' };
      const pending = [Promise.withResolvers<void>(), Promise.withResolvers<void>()];
      const calls: typeof a[] = [];
      function write(source: typeof a) {
        calls.push(source);
        return pending[source === a ? 0 : 1].promise;
      }
      let reads = 0;
      let renders = 0;
      function Value() {
        renders++;
        return <span>Same value</span>;
      }
      let move!: () => void;
      function Table() {
        const [sources, setSources] = useState([a, b]);
        move = () => setSources([b, a]);
        const items = sources.map((source) => ({
          id: source.id,
          k: 'Document',
          v: <Value />,
          get copy() {
            reads++;
            return { label: 'Copy URL', write: () => write(source) };
          },
        }));
        const reorder: t.KeyValue.Reorder | undefined = mode === 'reorder'
          ? { getItemId: (item) => `drag:${item.id}`, onChange() {} }
          : undefined;
        return <KeyValue.UI items={items} animation={mode === 'projection'} reorder={reorder} />;
      }
      using view = await TestReact.render(<Table />);
      const ui = within(view.container);
      const [first, second] = ui.getAllByRole('button');
      const statuses = () => ui.getAllByRole('status').map((el) => el.textContent);
      act(() => first.click());
      act(() => second.click());
      expect(calls[0]).to.equal(a);
      expect(calls[1]).to.equal(b);
      act(move);
      expect(ui.getAllByRole('button')[0]).to.equal(second);
      expect(ui.getAllByRole('button')[1]).to.equal(first);
      act(() => first.click());
      expect(calls).to.have.length(2);
      const before = { reads, renders };
      await act(() => pending[0].resolve());
      expect(statuses()).to.eql(['', 'Copied']);
      await act(() => pending[1].reject(new Error('Refused')));
      expect(statuses()).to.eql(['Copy failed', 'Copied']);
      expect({ reads, renders }).to.eql(before);
    });
  }

  for (const mode of ['static', 'reorder', 'group', 'revision']) {
    it(`${mode} → replacing the Copy subject discards a held press`, async () => {
      const first = row('first');
      const writes: string[] = [];
      let replace!: () => void;
      function Table() {
        const [id, setId] = useState<string>();
        replace = () => setId('1');
        const write = () => {
          writes.push(id ?? 'slot');
          return Promise.resolve();
        };
        const revision = mode === 'revision' && id ? 1 : undefined;
        const copy = { label: 'Copy reference', write, revision };
        const v = <input defaultValue='original' />;
        const leaf = { k: 'Reference', v, copy };
        // Explicit ID "1" must not collide with fallback slot 1, even in a stable drag shell.
        const item: t.KeyValue.Item = mode === 'group'
          ? { kind: 'group', id: id ?? 'old', items: [{ ...leaf, id: 'same' }] }
          : { ...leaf, id: mode === 'revision' ? undefined : id };
        const reorder: t.KeyValue.Reorder | undefined = mode === 'reorder' || mode === 'group'
          ? { getItemId: (item) => item === first ? 'first' : 'reference', onChange() {} }
          : undefined;
        return <KeyValue.UI items={[first, item]} reorder={reorder} />;
      }
      using view = await TestReact.render(<Table />);
      const button = () => within(view.container).getByRole('button');
      const original = button();
      const draft = within(view.container).getByRole<HTMLInputElement>('textbox');
      act(() => draft.focus());
      draft.value = 'edited';
      act(() => DomMock.Mouse.down(original));
      act(replace);
      await act(() => {
        DomMock.Mouse.up(button());
        return Schedule.micro();
      });
      expect(writes).to.be.empty;
      expect(button()).not.to.equal(original);
      if (mode !== 'static') {
        expect(document.activeElement === draft).to.be.true;
        expect(draft.value).to.eql('edited');
      }
      await act(() => {
        button().click();
        return Schedule.micro();
      });
      expect(writes).to.eql(['1']);
    });
  }
});
