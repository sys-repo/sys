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
import { Time } from '../common.ts';
import { KeyValue } from '../mod.ts';
import { SAMPLE } from '../-spec/-u.sample.items.tsx';
import { cursorRoot, focusRoot, row, target } from './u.fixture.cursor.ts';
import { keydown } from './u.fixture.keyboard.ts';

// Check what is available to the browser. The DOM mock does not perform sequential navigation.
function availableLinks(root: HTMLElement) {
  return [...root.querySelectorAll('a')].filter((a) => !a.closest('[inert]'));
}

describe('KeyValue.UI: Tab from the browsed row', () => {
  DomMock.init({ beforeEach, afterEach });

  const charlie = { id: 'links:charlie', back: 'A', forward: 'C1' };
  const delta = { id: 'links:delta', back: 'C2', forward: 'E' };
  const traversal = [
    { id: 'links:alpha', back: undefined, forward: 'A' },
    { id: 'links:bravo', back: 'A', forward: 'C1' },
    charlie,
    delta,
    { id: 'links:echo', back: 'C2', forward: 'E' },
    { id: 'last', back: 'E', forward: undefined },
  ];

  for (const mode of ['static', 'projection', 'reorder'] as const) {
    // Motion shells must preserve both a multi-stop row and a row without stops.
    const cases = mode === 'static' ? traversal : [charlie, delta];
    function table(id: string) {
      const items = [...SAMPLE.items('links')!.slice(0, 5), row('last')];
      const changes: t.KeyValue.Cursor.Change[] = [];
      const cursor: t.KeyValue.Cursor.Props = {
        model: { current: target(id) },
        onChange: (e) => changes.push(e),
      };
      const animation = mode === 'projection';
      const reorder = mode === 'reorder' ? { onChange() {} } : undefined;
      return { changes, element: <KeyValue.UI {...{ items, cursor, animation, reorder }} /> };
    }

    it(`${mode}: Shift+Tab finds the last stop before the item or leaves the table`, async () => {
      for (const { id, back } of cases) {
        const { element, changes } = table(id);
        using view = await TestReact.render(element);
        const root = focusRoot(view.container);
        const event = keydown(root, 'Tab', { shiftKey: true });
        expect(event.defaultPrevented, id).to.equal(!!back);
        expect(root.querySelector('[inert]')).to.be.null;
        if (back) {
          const stop = within(root).getByRole('link', { name: back });
          expect(document.activeElement, id).to.equal(stop);
          expect(changes.map((e) => e.reason), id).to.eql(['cursor:entry']);
          expect(keydown(stop, 'Tab', { shiftKey: true }).defaultPrevented).to.be.false;
        } else {
          expect(document.activeElement).to.equal(root);
          expect(changes).to.be.empty;
        }
      }
    });

    it(`${mode}: forward Tab starts at the current item → control focus restores all links`, async () => {
      for (const { id, forward } of cases) {
        const { element, changes } = table(id);
        using view = await TestReact.render(
          <>
            {element}
            <button type='button'>Outside</button>
          </>,
        );
        const root = focusRoot(view.container);
        const outside = view.container.querySelector('button')!;
        expect(keydown(root, 'Tab').defaultPrevented).to.be.false;
        expect(document.activeElement).to.equal(root);
        expect(changes).to.be.empty;
        const [first] = availableLinks(root);
        expect(first?.textContent, id).to.equal(forward);
        act(() => (first ?? outside).focus());
        expect(availableLinks(root).map((el) => el.textContent)).to.eql(['A', 'C1', 'C2', 'E']);
        if (id === charlie.id) {
          const c2 = availableLinks(root)[2];
          act(() => c2.focus());
          expect(keydown(c2, 'Escape').defaultPrevented).to.be.true;
          expect(document.activeElement).to.equal(root);
          keydown(root, 'Tab');
          expect(availableLinks(root)[0].textContent).to.equal('C1');
          act(() => root.blur());
          expect(changes).to.be.empty;
        }
      }
    });
  }

  it('nested group → skip earlier siblings at both levels, preserving caller tab indices', async () => {
    const cursor = { model: { current: target('group', 'label') }, onChange() {} };
    const items: t.KeyValue.Item[] = [
      { ...row('first'), v: <a href='/first'>First</a> },
      {
        kind: 'group',
        id: 'group',
        items: [
          { ...row('before'), v: <a href='/before'>Before</a> },
          { id: 'label', k: <a href='/key'>Key</a>, v: <a tabIndex={-1} href='/v'>Value</a> },
        ],
      },
      { ...row('last'), v: <a href='/last'>Last</a> },
    ];
    using view = await TestReact.render(<KeyValue.UI items={items} cursor={cursor} />);
    const root = focusRoot(view.container);
    const links = availableLinks(root);
    expect(keydown(root, 'Tab', { shiftKey: true }).defaultPrevented).to.be.true;
    expect(document.activeElement).to.equal(links[1]);
    act(() => root.focus());
    keydown(root, 'Tab');
    expect(availableLinks(root).map((el) => el.textContent)).to.eql(['Key', 'Value', 'Last']);
    expect(links.map((el) => el.tabIndex)).to.eql([0, 0, 0, -1, 0]);
    act(() => links[2].focus());
    for (const shiftKey of [true, false]) {
      expect(keydown(links[2], 'Tab', { shiftKey }).defaultPrevented).to.be.false;
      expect(availableLinks(root)).to.eql(links);
    }
  });

  it('reaches a label across groups, skipping nested tables, Copy and unavailable controls', async () => {
    const cursor = { model: { current: target('group', 'here') }, onChange() {} };
    const nested = [{ ...row('inner'), v: <a href='/nested'>Nested</a> }];
    const skip = (
      <>
        <button type='button' disabled>Disabled</button>
        <span role='button' tabIndex={0} aria-disabled='true'>Disabled action</span>
        <input type='hidden' />
        <a tabIndex={-1} href='/skip'>Opted out</a>
        <span hidden>
          <button type='button'>Hidden</button>
        </span>
        <button type='button' style={{ visibility: 'hidden' }}>Invisible</button>
        <span inert>
          <a href='/inert'>Inert</a>
        </span>
        <KeyValue.UI items={nested} cursor={cursor} />
        <KeyValue.UI items={nested} />
      </>
    );
    const copy = { 'aria-label': 'Copy', onCopy: () => Promise.resolve() };
    const items: t.KeyValue.Item[] = [
      { id: 'label', k: <button type='button'>Label</button>, v: skip, copy },
      { kind: 'group', id: 'group', items: [row('plain'), row('here')] },
    ];
    using view = await TestReact.render(<KeyValue.UI items={items} cursor={cursor} />);
    const root = focusRoot(view.container);
    const label = root.querySelector('button')!;
    expect(keydown(root, 'Tab', { shiftKey: true }).defaultPrevented).to.be.true;
    expect(document.activeElement).to.equal(label);
    act(() => root.focus());
    label.disabled = true;
    expect(keydown(root, 'Tab', { shiftKey: true }).defaultPrevented).to.be.false;
    expect(document.activeElement).to.equal(root);
  });

  it('respects the checked stop in a radio group and does not activate it', async () => {
    const cursor = { model: { current: target('last') }, onChange() {} };
    const v = (
      <>
        <input type='radio' name='size' defaultChecked />
        <input type='radio' name='size' />
      </>
    );
    const items = [{ ...row('size'), v }, row('last')];
    using view = await TestReact.render(<KeyValue.UI items={items} cursor={cursor} />);
    const root = focusRoot(view.container);
    const [checked, other] = root.querySelectorAll('input');
    expect(keydown(root, 'Tab', { shiftKey: true }).defaultPrevented).to.be.true;
    expect(document.activeElement).to.equal(checked);
    expect(checked.checked).to.be.true;
    expect(other.checked).to.be.false;
  });

  it('can still back out through the root when the host declines focus entry', async () => {
    const cursor = { model: SAMPLE.cursor('links'), onChange() {} };
    using view = await TestReact.render(
      <KeyValue.UI items={SAMPLE.items('links')} cursor={cursor} />,
    );
    const root = focusRoot(view.container);
    const [a] = availableLinks(root);
    const back = (el: HTMLElement) => keydown(el, 'Tab', { shiftKey: true }).defaultPrevented;
    expect(back(root)).to.be.true;
    expect(document.activeElement).to.equal(a);
    expect(back(a)).to.be.false;
    act(() => root.focus()); // The browser's preceding stop from A.
    expect(back(root)).to.be.false;
    expect(document.activeElement).to.equal(root);
    act(() => root.blur());
    act(() => root.focus());
    expect(back(root)).to.be.true;
    expect(document.activeElement).to.equal(a);
  });

  for (const id of ['declined', undefined]) {
    const reason = id ? 'declined focus entry' : 'a missing ID';
    it(`Shift+Tab exits through a nested table after ${reason}`, async () => {
      const changes: t.KeyValue.Cursor.Change[] = [];
      const cursor = {
        model: { current: target('last') },
        onChange: (e: t.KeyValue.Cursor.Change) => changes.push(e),
      };
      const nested = <KeyValue.UI items={[{ id: 'n', k: <a href='/n'>N</a> }]} />;
      const items = [{ id: 'first', k: nested }, { id, k: <a href='/b'>B</a> }, row('last')];
      using view = await TestReact.render(<KeyValue.UI items={items} cursor={cursor} />);
      const root = focusRoot(view.container);
      const [n, b] = availableLinks(root);
      const back = (el: HTMLElement) => keydown(el, 'Tab', { shiftKey: true }).defaultPrevented;
      expect(back(root)).to.be.true;
      expect(document.activeElement).to.equal(b);
      expect(back(b)).to.be.false;
      act(() => n.focus());
      // Stopping propagation does not cancel the browser's next focus move.
      if (!id) n.addEventListener('keydown', (e) => e.stopPropagation(), { once: true });
      expect(back(n)).to.be.false;
      act(() => root.focus());
      expect(back(root)).to.be.false;
      expect(document.activeElement).to.equal(root);
      expect(changes.map((e) => e.next.current)).to.eql(id ? [target(id)] : []);
    });
  }

  it('a nested current item never sets the starting point of its parent table', async () => {
    const cursor = { model: SAMPLE.cursor('links'), onChange() {} };
    const nested = <KeyValue.UI items={SAMPLE.items('links')} cursor={cursor} />;
    const items = [{ ...row('before'), v: <a href='/before'>Before</a> }, { k: '', v: nested }];
    using view = await TestReact.render(<KeyValue.UI items={items} cursor={cursor} />);
    const root = focusRoot(view.container);
    expect(keydown(root, 'Tab', { shiftKey: true }).defaultPrevented).to.be.false;
    keydown(root, 'Tab');
    expect(root.querySelector('[inert]')).to.equal(null);
    const child = focusRoot(root);
    keydown(child, 'Tab');
    expect(availableLinks(root)[0].textContent).to.equal('Before');
    expect(availableLinks(child)[0].textContent).to.equal('C1');
    act(() => child.blur());
    expect(root.querySelector('[inert]')).to.equal(null);
  });

  it('only unclaimed Tab or Shift+Tab at the focused root applies, even if focus never moves', async () => {
    const items = SAMPLE.items('links')!;
    const cursor = { model: SAMPLE.cursor('links'), onChange() {} };
    using view = await TestReact.render(<KeyValue.UI items={items} cursor={cursor} />);
    const root = cursorRoot(view.container);
    const first = () => availableLinks(root)[0].textContent;
    keydown(root, 'Tab');
    expect(first()).to.equal('A');
    expect(keydown(root, 'Tab', { shiftKey: true }).defaultPrevented).to.be.false;
    act(() => root.focus());
    const mods = [{ ctrlKey: true }, { altKey: true }, { metaKey: true }, { isComposing: true }];
    for (const shiftKey of [true, false]) {
      for (const init of mods) {
        expect(keydown(root, 'Tab', { ...init, shiftKey }).defaultPrevented).to.be.false;
        expect(first()).to.equal('A');
      }
      root.addEventListener('keydown', (e) => e.preventDefault(), { once: true });
      keydown(root, 'Tab', { shiftKey });
      expect(document.activeElement).to.equal(root);
    }
    expect(first()).to.equal('A');
    document.addEventListener('keydown', (e) => e.preventDefault(), { once: true });
    expect(keydown(root, 'Tab').defaultPrevented).to.be.true;
    await Time.delay(0);
    expect(document.activeElement).to.equal(root);
    expect(first()).to.equal('A');
  });
});
