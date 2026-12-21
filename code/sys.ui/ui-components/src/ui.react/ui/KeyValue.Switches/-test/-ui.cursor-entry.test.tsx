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
import { cursorRoot, entryChange, firstBoundary } from '../../KeyValue/-test/u.fixture.cursor.ts';
import { keydown } from '../../KeyValue/-test/u.fixture.keyboard.ts';
import { Switches } from '../mod.ts';

describe('KeyValue.Switches: cursor-entry interaction', () => {
  DomMock.init({ beforeEach, afterEach });

  const models = [
    { name: 'absent', model: {}, canRetarget: false },
    { name: 'saved key', model: { current: { path: ['alpha'], part: 'key' } }, canRetarget: false },
    {
      name: 'saved value',
      model: { current: { path: ['alpha'], part: 'value' } },
      canRetarget: false,
    },
    { name: 'path only', model: { current: { path: ['bravo'] } }, canRetarget: true },
  ];
  for (const { name, model, canRetarget } of models) {
    it(`${name}: plain click requires a row cursor; Option-click can enter`, async () => {
      for (const altKey of [false, true]) {
        const changes: t.KeyValue.Cursor.Change[] = [];
        const toggles: t.ObjectPath[] = [];
        const Table = () => {
          const [cursor, setCursor] = useState<t.KeyValue.Cursor.Model>(model);
          return (
            <>
              <button type='button'>Before</button>
              <Switches.UI
                cursor={{
                  model: cursor,
                  onChange(e) {
                    changes.push(e);
                    setCursor(e.next);
                  },
                }}
                items={[
                  { id: 'alpha', onToggle: (e) => toggles.push(e.command.payload.target.path) },
                  { id: 'bravo' },
                ]}
              />
            </>
          );
        };
        using view = await TestReact.render(<Table />);
        const before = within(view.container).getByRole('button', { name: 'Before' });
        const root = cursorRoot(view.container);
        act(() => before.focus());
        act(() => DomMock.Mouse.click(firstBoundary(root), { altKey, detail: 1 }));

        const enters = altKey || canRetarget;
        expect(changes).to.have.length(enters ? 1 : 0);
        expect(document.activeElement).to.equal(enters ? root : before);
        expect(toggles).to.be.empty;
        if (enters) {
          const change = entryChange(changes[0]);
          expect(change.entry).to.eql(altKey ? 'option-click' : 'click');
          expect(change.next.current).to.eql({ path: ['alpha'] });
        }
        const space = keydown(enters ? root : before, ' ');
        expect(space.defaultPrevented).to.eql(enters);
        expect(toggles).to.eql(enters ? [['alpha']] : []);
      }
    });
  }

  it('does not toggle labels on cursor-entry clicks', async () => {
    const toggles: string[] = [];
    const cursor: string[] = [];
    const res = await TestReact.render(
      <Switches.UI
        cursor={{ onChange: (e) => cursor.push(e.next.current?.path.join('/') ?? '') }}
        items={[{ id: 'alpha', value: false, onToggle: (e) => toggles.push(e.item.id) }]}
      />,
      { strict: false },
    );

    const label = within(res.container).getByText('alpha');
    act(() => DomMock.Mouse.click(label, { altKey: true, detail: 1 }));

    expect(toggles).to.eql([]);
    expect(cursor).to.eql(['alpha']);

    act(() => res.dispose());
    await Promise.resolve();
  });

  it('does not toggle value-side switches on cursor-entry clicks', async () => {
    const toggles: string[] = [];
    const res = await TestReact.render(
      <Switches.UI
        cursor={{ onChange: () => undefined }}
        items={[{ id: 'alpha', value: false, onToggle: (e) => toggles.push(e.item.id) }]}
      />,
      { strict: false },
    );

    const button = within(res.container).getByRole('switch');
    act(() => DomMock.Mouse.click(button, { altKey: true, detail: 1 }));

    expect(toggles).to.eql([]);

    act(() => res.dispose());
    await Promise.resolve();
  });

  it('does not treat unrelated modified clicks as cursor-entry suppression', async () => {
    const toggles: string[] = [];
    const res = await TestReact.render(
      <Switches.UI
        cursor={{ onChange: () => undefined }}
        items={[{ id: 'alpha', value: false, onToggle: (e) => toggles.push(e.item.id) }]}
      />,
      { strict: false },
    );

    const label = within(res.container).getByText('alpha');
    act(() => DomMock.Mouse.click(label, { ctrlKey: true, detail: 1 }));

    expect(toggles).to.eql(['alpha']);

    act(() => res.dispose());
    await Promise.resolve();
  });
});
