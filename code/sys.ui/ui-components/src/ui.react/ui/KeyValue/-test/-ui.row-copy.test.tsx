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
import { row, target } from './u.fixture.cursor.ts';

const noWrite = () => Promise.resolve();

function mousePress(el: HTMLElement) {
  const win = el.ownerDocument.defaultView!;
  const init = { pointerType: 'mouse', isPrimary: true, bubbles: true, cancelable: true };
  const event = new win.PointerEvent('pointerdown', init);
  act(() => {
    el.dispatchEvent(event);
    el.dispatchEvent(new win.PointerEvent('pointerup', init));
  });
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
      function onCopy() {
        copies++;
        return Promise.resolve();
      }
      const items = [row('state'), {
        id: 'document',
        k: 'Document',
        v: 'Sample document',
        href: url,
        copy: { 'aria-label': label, onCopy },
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

      act(() => {
        DomMock.Mouse.activate(copy);
        copy.dispatchEvent(new win.MouseEvent('click', { bubbles: true, detail: 1 }));
      });
      expect(copies).to.eql(1);
      expect(changes).to.eql([]);

      touch(copy, 'touchstart');
      touch(copy, 'touchend');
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
      { ...row('sample'), copy: { 'aria-label': 'Copy sample', onCopy: noWrite } },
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
    // Motion looks up scroll ancestors via the global, not the event's window.
    using cleanup = new DisposableStack();
    if (!('getComputedStyle' in globalThis)) {
      const win = document.defaultView!;
      Object.assign(globalThis, { getComputedStyle: win.getComputedStyle.bind(win) });
      cleanup.defer(() => Reflect.deleteProperty(globalThis, 'getComputedStyle'));
    }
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
      const copy = show ? { 'aria-label': 'Copy draft', onCopy: noWrite } : undefined;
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
    function onCopy() {
      writes++;
      return Promise.resolve();
    }
    const items = [{ k: 'Reference', copy: { 'aria-label': 'Copy reference', onCopy } }];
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

  it('only the row with a host-supplied status reports a copy outcome', async () => {
    const items: t.KeyValue.Item.Row[] = [
      { k: 'Plain', copy: { 'aria-label': 'Copy plain', onCopy: noWrite } },
      {
        k: 'Confirmed',
        copy: { 'aria-label': 'Copy result', onCopy: noWrite, status: { kind: 'copied', id: 1 } },
      },
    ];
    using view = await TestReact.render(<KeyValue.UI items={items} />);
    expect(within(view.container).getByRole('status').textContent).to.eql('Copied');
  });
});
