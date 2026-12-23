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
} from '../../../-test.ts';
import { DataAttr } from '../common.ts';
import { KeyValue } from '../mod.ts';
import { boundarySelector, focusRoot, row, selectElement, target } from './u.fixture.cursor.ts';
import { pressOptionEnter as press } from './u.fixture.keyboard.ts';

describe('KeyValue.Cursor keyboard insertion', () => {
  DomMock.init({ beforeEach, afterEach });

  it('focused root → insert and adopt the host item immediately after the current row', async () => {
    using ctx = await renderProbe({ current: target('alpha') });
    const root = focusRoot(ctx.container);
    expect(press(document).defaultPrevented).to.be.false;
    expect(ctx.changes).to.be.empty;
    expect(press(root).defaultPrevented).to.be.true;
    expect(ctx.changes.map((e) => e.item)).to.eql([{ id: 'inserted', kind: 'hr' }]);
    const shells = root.querySelectorAll(boundarySelector);
    const paths = Array.from(shells, (el) => el.getAttribute(DataAttr.cursorPath));
    expect(paths).to.eql(['/alpha', '/inserted', '/bravo']);
  });

  it('disabled insertion leaves the chord unclaimed', async () => {
    using ctx = await renderProbe({ enabled: false, current: target('alpha') });
    expect(press(focusRoot(ctx.container)).defaultPrevented).to.be.false;
    expect(ctx.changes).to.be.empty;
  });

  it('without a current item the root owns entry, not insertion', async () => {
    using ctx = await renderProbe({});
    expect(press(focusRoot(ctx.container)).defaultPrevented).to.be.true;
    expect(ctx.changes).to.be.empty;
  });

  it('does not insert from a focused element outside the cursor root', async () => {
    using ctx = await renderProbe({ current: target('alpha') });
    using outside = await TestReact.render(<input />);
    const input = selectElement(outside.container, 'input');
    act(() => input.focus());
    expect(press(input).defaultPrevented).to.be.false;
    expect(document.activeElement).to.equal(input);
    expect(ctx.changes).to.be.empty;
  });

  for (const selector of ['button', '[tabindex="-1"]']) {
    it(`Option+Enter yields to a focused ${selector} in the current row`, async () => {
      const items = [{
        id: 'alpha',
        k: <span tabIndex={-1}>Details</span>,
        v: <button type='button'>toggle</button>,
      }];
      using ctx = await renderProbe({ current: target('alpha'), items });
      const control = selectElement(ctx.container, selector);
      act(() => control.focus());
      expect(document.activeElement).to.equal(control);
      expect(press(control).defaultPrevented).to.be.false;
      expect(ctx.changes).to.be.empty;
      expect(press(focusRoot(ctx.container)).defaultPrevented).to.be.true;
      expect(ctx.changes).to.have.length(1);
    });
  }

  it('accepts only uncommanded Option/Alt+Enter', async () => {
    using ctx = await renderProbe({ current: target('alpha') });
    const root = focusRoot(ctx.container);
    for (const init of [{ shiftKey: true }, { ctrlKey: true }, { metaKey: true }]) {
      expect(press(root, init).defaultPrevented).to.be.false;
    }
    expect(ctx.changes).to.be.empty;
  });
});

async function renderProbe(args: {
  enabled?: boolean;
  current?: t.KeyValue.Cursor.Target;
  items?: t.KeyValue.Item[];
}) {
  const changes: t.KeyValue.Cursor.Insert.Change[] = [];
  const cursor = { model: { current: args.current }, onChange() {} };
  const initial = args.items ?? [row('alpha'), row('bravo')];
  function Host() {
    const [items, setItems] = useState<t.KeyValue.Item[]>(initial);
    const { ref } = KeyValue.Cursor.Keyboard.useInsertAfter({
      enabled: args.enabled,
      items,
      cursor,
      createItem: () => ({ id: 'inserted', kind: 'hr' }),
      onChange(e) {
        changes.push(e);
        setItems(e.next);
      },
    });
    return (
      <div ref={ref}>
        <KeyValue.UI items={items} cursor={cursor} />
      </div>
    );
  }
  const view = await TestReact.render(<Host />);
  return { changes, container: view.container, [Symbol.dispose]: () => view.dispose() };
}
