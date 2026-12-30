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
import { focusRoot } from '../../KeyValue/-test/u.fixture.cursor.ts';
import { keydown, keyup } from '../../KeyValue/-test/u.fixture.keyboard.ts';
import { KeyValue } from '../../KeyValue/mod.ts';
import { Switches } from '../mod.ts';

const current = { path: ['group', 'bravo'] };

describe('KeyValue.Switches: cursor Space action', () => {
  DomMock.init({ beforeEach, afterEach });

  for (const entry of [undefined, 'click'] as const) {
    it(`${entry ?? 'default'}: row Space and native switch activation each toggle once`, async () => {
      const toggles: t.KeyValueSwitches.Item.Toggle.Args[] = [];
      const onToggle: t.KeyValueSwitches.Item.Toggle.Handler = (e) => toggles.push(e);
      const changes: t.KeyValue.Cursor.Change[] = [];
      using view = await TestReact.render(
        <Switches.UI
          cursor={{ entry, model: { current }, onChange: (e) => changes.push(e) }}
          items={[
            { id: 'bravo', value: false, onToggle },
            {
              id: 'group',
              kind: 'group',
              items: [{ id: 'alpha', onToggle }, { id: 'bravo', value: true, onToggle }],
            },
          ]}
        />,
      );
      const root = focusRoot(view.container);
      expect(keydown(root, ' ').defaultPrevented).to.be.true;
      expect(toggles.length).to.equal(1);
      const [row] = toggles;
      expect(row.item.id).to.equal('bravo');
      expect([row.current, row.next]).to.eql([true, false]);
      expect(row.command).to.eql({
        name: 'keyvalue-switches:toggle',
        payload: { target: current, next: false },
      });
      expect(row.source.kind).to.equal('cursor-keyboard');
      expect(row.synthetic).to.be.undefined;

      const button = within(root).getAllByRole('switch')[2];
      act(() => button.focus());
      expect(keydown(button, ' ').defaultPrevented).to.be.false;
      keyup(button, ' ');
      expect(toggles.length).to.equal(1);
      // The mock does not synthesize the native click from Space. Deliver it separately.
      act(() => DomMock.Mouse.click(button, { detail: 0 }));
      expect(toggles.map((e) => e.command.payload.target)).to.eql([current, current]);
      const native = toggles[1];
      expect(native.source.kind).to.equal('pointer');
      if (native.source.kind === 'pointer') expect(native.source.event).to.equal(native.synthetic);
      expect(native.synthetic?.detail).to.equal(0);
      expect(document.activeElement).to.equal(button);
      expect(changes).to.be.empty;

      act(() => DomMock.Mouse.click(button, { detail: 1, altKey: !entry }));
      expect(toggles.length).to.equal(2);
    });
  }

  for (const override of [false, true]) {
    it(`${override ? 'row override' : 'root fallback'} → label, switch and cursor Space`, async () => {
      type Args = t.KeyValueSwitches.Item.Toggle.Args;
      const rootToggles: Args[] = [];
      const rowToggles: Args[] = [];
      const row: t.KeyValueSwitches.Row = {
        id: 'bravo',
        label: 'Nested Bravo',
        value: true,
        onToggle: override ? (e) => rowToggles.push(e) : undefined,
      };
      using view = await TestReact.render(
        <Switches.UI
          cursor={{ model: { current }, onChange() {} }}
          onToggle={(e) => rootToggles.push(e)}
          items={[
            { id: 'bravo' },
            { id: 'before-group' },
            { kind: 'hr' },
            { id: 'group', kind: 'group', items: [{ kind: 'hr' }, row] },
          ]}
        />,
      );

      const controls = within(view.container);
      const label = controls.getByText('Nested Bravo');
      const button = controls.getByRole('switch', { name: 'Nested Bravo' });
      act(() => DomMock.Mouse.click(label, { detail: 1 }));
      act(() => DomMock.Mouse.click(button, { detail: 1 }));
      const root = focusRoot(view.container);
      expect(keydown(root, ' ').defaultPrevented).to.be.true;
      expect(keydown(root, ' ', { repeat: true }).defaultPrevented).to.be.true;

      const toggles = override ? rowToggles : rootToggles;
      expect(override ? rootToggles : rowToggles).to.be.empty;
      expect(toggles.map((e) => e.source.kind)).to.eql(['pointer', 'pointer', 'cursor-keyboard']);
      expect(toggles[0].synthetic?.target).to.equal(label);
      expect(toggles[1].synthetic?.target).to.equal(button);
      expect(toggles[2].synthetic).to.be.undefined;
      for (const e of toggles) {
        expect(e.item).to.equal(row);
        expect(e.index).to.equal(1);
        expect(e.current).to.be.true;
        expect(e.next).to.be.false;
        expect(e.command).to.eql({
          name: 'keyvalue-switches:toggle',
          payload: { target: current, next: false },
        });
      }
      expect(button.getAttribute('aria-checked')).to.equal('true'); // The host refused the request.
    });
  }

  it('keeps the toggled value with the current switch after keyboard reorder', async () => {
    function Probe() {
      const [items, setItems] = useState([
        { id: 'alpha', value: false },
        { id: 'bravo', value: false },
      ]);
      const onToggle: t.KeyValueSwitches.Item.Toggle.Handler = ({ item, next }) => {
        setItems((prev) => prev.map((row) => row.id === item.id ? { ...row, value: next } : row));
      };
      return (
        <Switches.UI
          cursor={{ model: { current: { path: ['alpha'] } }, onChange() {} }}
          items={items}
          onToggle={onToggle}
          reorder={{
            onChange(e) {
              setItems(e.next.map(({ id }) => items.find((row) => row.id === id)!));
            },
          }}
        />
      );
    }

    using view = await TestReact.render(<Probe />);
    const root = focusRoot(view.container);
    const controls = within(root);
    const alpha = () => controls.getByRole('switch', { name: 'alpha' });
    const checked = () =>
      controls.getAllByRole('switch').map((el) => el.getAttribute('aria-checked'));

    expect(controls.getAllByRole('switch')[0]).to.equal(alpha());
    expect(keydown(root, ' ').defaultPrevented).to.be.true;
    keyup(root, ' ');
    expect(checked()).to.eql(['true', 'false']);

    expect(keydown(root, 'ArrowDown', { altKey: true }).defaultPrevented).to.be.true;
    keyup(root, 'ArrowDown', { altKey: true });
    expect(controls.getAllByRole('switch')[1]).to.equal(alpha());
    expect(checked()).to.eql(['false', 'true']);

    expect(keydown(root, ' ').defaultPrevented).to.be.true;
    keyup(root, ' ');
    expect(checked()).to.eql(['false', 'false']);
  });

  it('rejects saved cell targets instead of treating them as row permission', async () => {
    const toggles: string[] = [];
    for (const part of ['key', 'value'] as const) {
      const stale = { path: ['alpha'], part };
      using view = await TestReact.render(
        <Switches.UI
          cursor={{ model: { current: stale }, onChange() {} }}
          items={[{ id: 'alpha', onToggle: (e) => toggles.push(e.item.id) }]}
        />,
      );
      const root = focusRoot(view.container);
      expect(keydown(root, ' ').defaultPrevented).to.be.false;
    }
    expect(toggles).to.be.empty;
  });

  it('cancels owned Space repeats without toggling again', async () => {
    const targets: t.KeyValue.Cursor.Target[] = [];
    using view = await TestReact.render(
      <Switches.UI
        cursor={{ model: { current: { path: ['alpha'] } }, onChange() {} }}
        items={[{ id: 'alpha', onToggle: (e) => targets.push(e.command.payload.target) }]}
      />,
    );
    const root = focusRoot(view.container);
    expect(keydown(root, ' ').defaultPrevented).to.be.true;
    expect(keydown(root, ' ', { repeat: true }).defaultPrevented).to.be.true;
    expect(targets).to.eql([{ path: ['alpha'] }]);
  });

  it('ignores handled, composing, modified and nested-root Space', async () => {
    const toggles: string[] = [];
    const cursor = { model: { current: { path: ['alpha'] } }, onChange() {} };
    const child = <KeyValue.UI items={[{ id: 'alpha', k: 'Child' }]} cursor={cursor} />;
    using view = await TestReact.render(
      <Switches.UI
        cursor={cursor}
        items={[{ id: 'alpha', label: child, onToggle: (e) => toggles.push(e.item.id) }]}
      />,
    );
    const root = focusRoot(view.container);
    root.addEventListener('keydown', (e) => e.preventDefault(), { once: true });
    keydown(root, ' ');
    keydown(root, ' ', { isComposing: true });
    keydown(root, ' ', { altKey: true });
    const nested = focusRoot(root);
    expect(keydown(nested, ' ').defaultPrevented).to.be.false;
    expect(toggles).to.be.empty;
  });

  for (const blockedBy of ['disabled row', 'disabled table', 'missing handler'] as const) {
    it(`${blockedBy} → no toggle, but the current row still owns Space`, async () => {
      const toggles: string[] = [];
      const onToggle: t.KeyValueSwitches.Item.Toggle.Handler = (e) => toggles.push(e.item.id);
      using view = await TestReact.render(
        <Switches.UI
          cursor={{ model: { current: { path: ['alpha'] } }, onChange() {} }}
          enabled={blockedBy !== 'disabled table'}
          onToggle={blockedBy === 'missing handler' ? undefined : onToggle}
          items={[{ id: 'alpha', enabled: blockedBy !== 'disabled row' }]}
        />,
      );
      const controls = within(view.container);
      const label = controls.getByText('alpha');
      const button = controls.getByRole<HTMLButtonElement>('switch', { name: 'alpha' });
      expect(label.getAttribute('aria-disabled')).to.equal('true');
      expect(button.disabled).to.be.true;
      act(() => DomMock.Mouse.click(label, { detail: 1 }));
      act(() => DomMock.Mouse.click(button, { detail: 1 }));
      expect(keydown(focusRoot(view.container), ' ').defaultPrevented).to.be.true;
      expect(toggles).to.be.empty;
    });
  }

  it('does not add generic activation behavior to KeyValue.UI', async () => {
    const activations: string[] = [];
    using view = await TestReact.render(
      <KeyValue.UI
        cursor={{ model: { current: { path: ['alpha'] } }, onChange() {} }}
        items={[{
          id: 'alpha',
          k: 'Alpha',
          v: <button type='button' onClick={() => activations.push('button')}>Action</button>,
        }]}
      />,
    );
    expect(keydown(focusRoot(view.container), ' ').defaultPrevented).to.be.false;
    expect(activations).to.be.empty;
  });

  it('keeps pointer toggles command-shaped with pointer provenance', async () => {
    const toggles: t.KeyValueSwitches.Item.Toggle.Args[] = [];
    using view = await TestReact.render(
      <Switches.UI
        cursor={{ onChange() {} }}
        items={[{ id: 'alpha', value: false, onToggle: (e) => toggles.push(e) }]}
      />,
    );
    const label = within(view.container).getByText('alpha');
    act(() => DomMock.Mouse.click(label, { detail: 1 }));
    expect(toggles.length).to.equal(1);
    expect(toggles[0].command.name).to.equal('keyvalue-switches:toggle');
    expect(toggles[0].command.payload.target).to.eql({ path: ['alpha'] });
    expect(toggles[0].source.kind).to.equal('pointer');
    expect(toggles[0].synthetic).not.to.be.undefined;
  });
});
