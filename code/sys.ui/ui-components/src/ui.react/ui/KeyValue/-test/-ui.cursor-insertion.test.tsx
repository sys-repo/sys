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
import { focusRoot, row, selectElement, target } from './u.fixture.cursor.ts';
import { pressOptionEnter as press } from './u.fixture.keyboard.ts';
import { KeyValue } from '../mod.ts';

type InsertChange = t.KeyValue.Cursor.Insert.Change;
type ProbeArgs = {
  readonly enabled?: boolean;
  readonly cursorEnabled?: boolean;
  readonly current?: t.KeyValue.Cursor.Target;
  readonly items?: t.KeyValue.Item[];
};

describe('KeyValue.Cursor keyboard insertion', () => {
  DomMock.init({ beforeEach, afterEach });

  it('inserts a host-provided item after the focused current cursor target', async () => {
    const ctx = await renderProbe({ current: target('alpha') });
    const root = focusRoot(ctx.container);
    expect(press(document).defaultPrevented).to.be.false;
    expect(ctx.changes).to.be.empty;
    const event = press(root);
    await Schedule.micro();

    expect(event.defaultPrevented).to.eql(true);
    expect(ctx.changes.map((e) => e.item)).to.eql([{ id: 'inserted:1', kind: 'hr' }]);
    expect(ctx.items()?.map((item) => item.id)).to.eql(['alpha', 'inserted:1', 'bravo']);

    await ctx.dispose();
  });

  it('does not insert when disabled or without a current cursor target', async () => {
    const disabled = await renderProbe({ enabled: false, current: target('alpha') });
    const disabledEvent = press(focusRoot(disabled.container));
    await Schedule.micro();

    expect(disabledEvent.defaultPrevented).to.eql(false);
    expect(disabled.changes.length).to.eql(0);
    await disabled.dispose();

    const missingCurrent = await renderProbe({});
    const missingEvent = press(focusRoot(missingCurrent.container));
    await Schedule.micro();

    // The root owns entry, but insertion still requires a current item.
    expect(missingEvent.defaultPrevented).to.be.true;
    expect(missingCurrent.changes.length).to.eql(0);
    await missingCurrent.dispose();
  });

  it('does not insert from an active element outside the cursor root', async () => {
    const ctx = await renderProbe({ current: target('alpha') });
    const outside = document.createElement('input');
    document.body.appendChild(outside);
    act(() => outside.focus());

    const event = press(outside);
    await Schedule.micro();

    expect(event.defaultPrevented).to.eql(false);
    expect(ctx.changes.length).to.eql(0);

    outside.remove();
    await ctx.dispose();
  });

  for (const selector of ['button', '[tabindex="-1"]']) {
    it(`Option+Enter yields to a focused ${selector} in the current row`, async () => {
      const ctx = await renderProbe({
        current: target('alpha'),
        items: [{
          id: 'alpha',
          k: <span tabIndex={-1}>Details</span>,
          v: <button type='button'>toggle</button>,
        }],
      });
      const control = selectElement(ctx.container, selector);
      act(() => control.focus());
      expect(document.activeElement).to.equal(control);
      const event = press(control);
      await Schedule.micro();
      expect(event.defaultPrevented).to.be.false;
      expect(ctx.changes).to.be.empty;

      const atRoot = press(focusRoot(ctx.container));
      await Schedule.micro();
      expect(atRoot.defaultPrevented).to.be.true;
      expect(ctx.changes).to.have.length(1);
      await ctx.dispose();
    });
  }

  it('accepts only uncommanded Option/Alt+Enter', async () => {
    const ctx = await renderProbe({ current: target('alpha') });
    const root = focusRoot(ctx.container);

    for (const init of [{ shiftKey: true }, { ctrlKey: true }, { metaKey: true }]) {
      expect(press(root, init).defaultPrevented).to.be.false;
    }
    expect(ctx.changes.length).to.eql(0);

    await ctx.dispose();
  });
});

async function renderProbe(args: ProbeArgs) {
  const changes: InsertChange[] = [];
  let latestItems: t.KeyValue.Item[] = [];

  const Probe: React.FC = () => {
    const [items, setItems] = React.useState<t.KeyValue.Item[]>(
      args.items ?? [row('alpha'), row('bravo')],
    );
    latestItems = items;
    const cursor = {
      enabled: args.cursorEnabled,
      model: { current: args.current },
    };
    const keyboardInsertion = KeyValue.Cursor.Keyboard.useInsertAfter({
      enabled: args.enabled,
      items,
      cursor,
      createItem: () => ({ id: `inserted:${changes.length + 1}`, kind: 'hr' }),
      onChange(e) {
        changes.push(e);
        setItems(e.next);
      },
    });

    return (
      <div ref={keyboardInsertion.ref}>
        <KeyValue.UI
          items={items}
          cursor={{
            enabled: args.cursorEnabled,
            model: cursor.model,
            onChange: () => undefined,
          }}
        />
      </div>
    );
  };

  const res = await TestReact.render(<Probe />, { strict: false });
  await Schedule.micro();

  return {
    changes,
    container: res.container,
    items: () => latestItems,
    async dispose() {
      act(() => res.dispose());
      await Schedule.micro();
    },
  };
}
