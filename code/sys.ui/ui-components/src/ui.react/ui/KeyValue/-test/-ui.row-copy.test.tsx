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
import { row, target } from './u.fixture.cursor.ts';

const noWrite = () => Promise.resolve();

describe('KeyValue row Copy', () => {
  DomMock.init({ beforeAll, afterAll });

  for (const kind of ['table', 'spaced'] as const) {
    it(`${kind}: Copy owns its press in a reorderable row`, async () => {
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

      // Observe the native bubbling phase where a drag listener would see the press.
      const win = copy.ownerDocument.defaultView!;
      const down = () => new win.Event('pointerdown', { bubbles: true, cancelable: true });
      const presses: (EventTarget | null)[] = [];
      view.container.addEventListener('pointerdown', (e) => presses.push(e.target));
      act(() => {
        link.dispatchEvent(down());
        expect(copy.dispatchEvent(down())).to.be.true;
        DomMock.Mouse.activate(copy);
        copy.dispatchEvent(new win.MouseEvent('click', { bubbles: true, detail: 1 }));
      });
      expect(presses).to.eql([link]);
      expect(copies).to.eql(1);
      expect(changes).to.eql([]);
    });
  }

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

  it('an ID-less row can copy, but a disabled KeyValue has no Copy tab stop or activation', async () => {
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
    expect([available.tabIndex, disabled.tabIndex]).to.eql([0, -1]);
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
