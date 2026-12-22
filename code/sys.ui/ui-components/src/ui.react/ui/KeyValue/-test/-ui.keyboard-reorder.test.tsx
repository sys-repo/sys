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
import { KeyValue } from '../mod.ts';
import {
  currentBoundary,
  currentSelector,
  cursorRoot,
  cursorRootSelector,
  firstChild,
  focusRoot,
  row,
  target,
} from './u.fixture.cursor.ts';
import { keydown, keyup } from './u.fixture.keyboard.ts';
import { dragFrame, pointer } from './u.fixture.reorder.ts';

const option = { altKey: true };
const held = { ...option, repeat: true };
const down = (el: EventTarget) => keydown(el, 'ArrowDown', option).defaultPrevented;
const repeatDown = (el: EventTarget) => keydown(el, 'ArrowDown', held).defaultPrevented;

describe('KeyValue.UI: keyboard reorder', () => {
  DomMock.init({ beforeEach, afterEach });

  it('hold through a divider and group → stop at the edge and reverse immediately', async () => {
    const a = row('a');
    const b = row('b');
    const hr = { kind: 'hr' } as const;
    const group: t.KeyValue.Item.Group = { id: 'group', kind: 'group', items: [row('child')] };
    const initial = [a, hr, b, group];
    const proposals: t.KeyValue.Item[][] = [];
    const events: string[] = [];
    const cursor: t.KeyValue.Cursor.Props = {
      entry: false,
      model: { current: target('a') },
      onChange: () => events.push('cursor'),
    };
    function Table() {
      const [items, setItems] = useState<t.KeyValue.Item[]>(initial);
      const reorder: t.KeyValue.Reorder = {
        // The row IDs are swapped, and the divider has no cursor ID.
        getItemId: (item) => item === a ? 'b' : item === b ? 'a' : item.id ?? 'line',
        onStart: () => events.push('start'),
        onEnd: () => events.push('end'),
        onChange({ next }) {
          proposals.push(next);
          setItems(next);
        },
      };
      return <KeyValue.UI items={items} cursor={cursor} reorder={reorder} />;
    }
    using view = await TestReact.render(<Table />);
    const root = focusRoot(view.container);
    const current = currentBoundary(root);
    function press(key: 'ArrowUp' | 'ArrowDown', init = option) {
      expect(keydown(root, key, init).defaultPrevented).to.be.true;
      return proposals.splice(0);
    }

    expect(press('ArrowUp')).to.eql([]);
    keyup(root, 'ArrowUp', option);
    expect(press('ArrowDown')).to.eql([[hr, a, b, group]]);
    expect(press('ArrowDown', held)).to.eql([[hr, b, a, group]]);
    expect(press('ArrowDown', held)).to.eql([[hr, b, group, a]]);
    expect(press('ArrowDown', held)).to.eql([]);
    expect(root.lastElementChild).to.equal(current);

    // Reverse before releasing Down. Its late keyup must not end the new hold.
    expect(press('ArrowUp')).to.eql([[hr, b, a, group]]);
    expect(repeatDown(root)).to.be.false;
    keyup(root, 'ArrowDown', option);
    expect(press('ArrowUp', held)).to.eql([[hr, a, b, group]]);
    expect(press('ArrowUp', held)).to.eql([initial]);
    expect(press('ArrowUp', held)).to.eql([]);
    keyup(root, 'ArrowUp', option);
    expect(root.firstElementChild).to.equal(current);
    expect(currentBoundary(root)).to.equal(current);
    expect(document.activeElement).to.equal(root);
    expect(events).to.be.empty;
  });

  it('refusal, delayed adoption and normalization → repeat from the rendered order only', async () => {
    const { cursor, changes } = recordingHost();
    const proposals: t.KeyValue.Item[][] = [];
    const a = row('a');
    const b = row('b');
    const c = row('c');
    let adopt!: (items: t.KeyValue.Item[]) => void;
    function Table() {
      const [items, setItems] = useState<t.KeyValue.Item[]>([a, b, c]);
      adopt = setItems;
      const reorder: t.KeyValue.Reorder = { onChange: ({ next }) => proposals.push(next) };
      return <KeyValue.UI items={items} cursor={cursor} reorder={reorder} />;
    }
    using view = await TestReact.render(<Table />);
    const root = focusRoot(view.container);
    const current = currentBoundary(root);
    down(root);
    repeatDown(root);
    expect(proposals.splice(0)).to.eql([[b, a, c], [b, a, c]]);
    expect(root.firstElementChild).to.equal(current);

    act(() => adopt([b, a, c]));
    repeatDown(root);
    expect(proposals.splice(0)).to.eql([[b, c, a]]);

    const updated = { ...a, v: 'updated' };
    act(() => adopt([c, updated, b]));
    repeatDown(root);
    expect(proposals.splice(0)).to.eql([[c, b, updated]]);

    keyup(root, 'ArrowDown', option);
    act(() => adopt([a, b, c]));
    expect(repeatDown(root)).to.be.false;
    expect(proposals).to.be.empty;
    expect(changes).to.be.empty;
  });

  it('a hold cannot transfer or resume after a change of identity or capability', async () => {
    const { cursor, reorder, changes } = recordingHost();
    const items = [row('a'), row('b'), row('c')];
    let update!: (props: t.KeyValue.Props) => void;
    function Table() {
      const [props, setProps] = useState<t.KeyValue.Props>({});
      update = setProps;
      return <KeyValue.UI items={items} cursor={cursor} reorder={reorder} {...props} />;
    }
    using view = await TestReact.render(<Table />);
    const root = focusRoot(view.container);
    const other = { ...cursor, model: { current: target('b') } };
    const interruptions: [string, t.KeyValue.Props][] = [
      ['new cursor ID, same reorder ID', {
        cursor: other,
        items: [row('b'), row('c')],
        reorder: { ...reorder, getItemId: (item) => item.id === 'b' ? 'a' : item.id },
      }],
      ['same cursor ID, new reorder ID', {
        reorder: { ...reorder, getItemId: (item) => `new:${item.id}` },
      }],
      ['removed item', { items: items.slice(1) }],
      ['disabled table', { enabled: false }],
      ['disabled navigation', { cursor: { ...cursor, navigation: false } }],
    ];
    for (const [reason, props] of interruptions) {
      down(root);
      act(() => update(props));
      act(() => update({}));
      expect(repeatDown(root), reason).to.be.false;
      expect(changes.splice(0), reason).to.eql(['move']);
    }
    down(root);
    act(() => update({ cursor: other }));
    expect(repeatDown(root)).to.be.false;
    expect(changes.splice(0)).to.eql(['move']);
    down(root);
    expect(changes).to.eql(['move']);
  });

  it('does not edit or navigate without a valid local direct item and both capabilities', async () => {
    const { cursor, reorder, changes } = recordingHost();
    const child = row('a');
    const items = [child, { kind: 'hr' as const, id: 'rule' }, row('b')];
    const group: t.KeyValue.Item.Group = { id: 'group', kind: 'group', items: [child] };
    const cell = { path: ['a'], part: 'key' };
    const at = (current?: t.KeyValue.Cursor.Target) => ({
      cursor: { ...cursor, model: { current } },
    });
    const cases: [string, t.KeyValue.Props][] = [
      ['disabled table', { enabled: false }],
      ['disabled reorder', { reorder: { ...reorder, enabled: false } }],
      ['no reorder callback', { reorder: {} }],
      ['duplicate reorder IDs', { reorder: { ...reorder, getItemId: () => 'duplicate' } }],
      ['disabled cursor', { cursor: { ...cursor, enabled: false } }],
      ['disabled navigation', { cursor: { ...cursor, navigation: false } }],
      ['no cursor callback', { cursor: { model: cursor.model } }],
      ['no current item', at()],
      ['stale item', at(target('elsewhere'))],
      ['missing parent', at(target('missing', 'a'))],
      ['saved cell', at(cell)],
      ['nested child reused at root', {
        items: [child, group, row('b')],
        ...at(target('group', 'a')),
      }],
      ['duplicate cursor IDs', {
        items: [child, row('a')],
        reorder: { ...reorder, getItemId: (i) => i === child ? '1' : '2' },
      }],
    ];
    for (const [reason, props] of cases) {
      using view = await TestReact.render(
        <KeyValue.UI items={items} cursor={cursor} reorder={reorder} {...props} />,
      );
      const root = firstChild(view.container);
      act(() => root.focus());
      expect(down(root), reason).to.be.false;
      expect(changes, reason).to.be.empty;
    }
  });

  it('malformed saved paths cannot select, page or move a row', async () => {
    const { cursor, reorder, changes } = recordingHost();
    const items = [row('a'), { kind: 'hr' as const, id: 'rule' }, row('b')];
    for (const saved of [{ path: 'a' }, {}]) {
      const current = saved as unknown as t.KeyValue.Cursor.Target;
      const props = { ...cursor, model: { current } };
      using view = await TestReact.render(
        <KeyValue.UI items={items} cursor={props} reorder={reorder} />,
      );
      const root = focusRoot(view.container);
      expect(down(root)).to.be.false;
      expect(keydown(root, 'PageDown').defaultPrevented).to.be.false;
      expect(changes).to.be.empty;
      expect(root.querySelector(currentSelector)).to.be.null;
    }
  });

  it('requires the focused root, an exact chord, and no native selection or prior claim', async () => {
    const { cursor, reorder, changes } = recordingHost();
    const v = <span tabIndex={-1}>Details</span>;
    const items = [{ ...row('a'), v }, row('b')];
    using view = await TestReact.render(
      <KeyValue.UI items={items} cursor={cursor} reorder={reorder} />,
    );
    const root = focusRoot(view.container);
    const details = within(root).getByText('Details');
    expect(down(details)).to.be.false;
    act(() => details.focus());
    expect(down(details)).to.be.false;
    expect(down(root)).to.be.false;
    act(() => root.focus());
    for (const flag of ['shiftKey', 'ctrlKey', 'metaKey', 'isComposing']) {
      const event = keydown(root, 'ArrowDown', { ...option, [flag]: true });
      expect(event.defaultPrevented, flag).to.be.false;
    }
    root.addEventListener('keydown', (e) => e.preventDefault(), { once: true });
    expect(down(root)).to.be.true;
    const selection = document.getSelection()!;
    selection.setBaseAndExtent(details.firstChild!, 0, details.firstChild!, 3);
    expect(down(root)).to.be.false;
    selection.removeAllRanges();
    // A repeat cannot start an edit after the original press was declined.
    expect(repeatDown(root)).to.be.false;
    expect(changes).to.be.empty;
    expect(down(root)).to.be.true;
    expect(changes).to.eql(['move']);
  });

  it('only a fresh chord starts or restarts a hold after interruption', async () => {
    const { cursor, reorder, changes } = recordingHost();
    const items = [{ ...row('a'), v: <input aria-label='Draft' /> }, row('b')];
    using view = await TestReact.render(
      <KeyValue.UI items={items} cursor={cursor} reorder={reorder} />,
    );
    const root = focusRoot(view.container);
    const input = within(root).getByRole('textbox');
    keydown(root, 'ArrowDown');
    keydown(root, 'Alt', option);
    expect(repeatDown(root)).to.be.false;
    expect(changes.splice(0)).to.eql(['cursor']);

    function interrupt(reason: string, run: () => void) {
      down(root);
      repeatDown(root);
      expect(changes.splice(0), reason).to.eql(['move', 'move']);
      run();
      expect(repeatDown(root), reason).to.be.false;
      expect(changes, reason).to.be.empty;
    }
    interrupt('modifier release', () => keyup(root, 'Alt'));
    interrupt('mixed chord', () => keydown(root, 'Shift', { ...option, shiftKey: true }));
    interrupt('composition', () => keydown(root, 'ArrowDown', { ...held, isComposing: true }));
    interrupt('canceled repeat', () => {
      root.addEventListener('keydown', (e) => e.preventDefault(), { once: true });
      repeatDown(root);
    });
    interrupt('selection', () => {
      const selection = document.getSelection()!;
      selection.selectAllChildren(root);
      expect(repeatDown(root)).to.be.false;
      selection.removeAllRanges();
    });
    interrupt('focus returns from a control', () => {
      act(() => input.focus());
      act(() => root.focus());
    });
    interrupt('pointer takeover between repeats', () => {
      pointer('pointerdown', root.lastElementChild!);
      pointer('pointerup', document.body);
    });
  });

  it('release Alt → plain repeat browses, restoring Alt cannot edit the new row', async () => {
    const moves: string[] = [];
    const targets: t.KeyValue.Cursor.Model['current'][] = [];
    function Table() {
      const [items, setItems] = useState<t.KeyValue.Item[]>(['a', 'b', 'c', 'd', 'e'].map(row));
      const [model, setModel] = useState<t.KeyValue.Cursor.Model>({ current: target('a') });
      const cursor: t.KeyValue.Cursor.Props = {
        model,
        onChange({ next }) {
          targets.push(next.current);
          setModel(next);
        },
      };
      const reorder: t.KeyValue.Reorder = {
        onChange({ next }) {
          moves.push(next.map((item) => item.id).join(''));
          setItems(next);
        },
      };
      return <KeyValue.UI items={items} cursor={cursor} reorder={reorder} />;
    }
    using view = await TestReact.render(<Table />);
    const root = focusRoot(view.container);
    expect(down(root)).to.be.true;
    expect(repeatDown(root)).to.be.true;
    expect(moves.splice(0)).to.eql(['bacde', 'bcade']);
    expect(targets).to.be.empty;

    expect(keyup(root, 'Alt').defaultPrevented).to.be.false;
    expect(keydown(root, 'ArrowDown', { repeat: true }).defaultPrevented).to.be.true;
    expect(targets).to.eql([target('d')]);
    expect(keydown(root, 'Alt', option).defaultPrevented).to.be.false;
    expect(repeatDown(root)).to.be.false;
    expect(moves).to.be.empty;

    keyup(root, 'ArrowDown', option);
    expect(down(root)).to.be.true;
    expect(moves).to.eql(['bcaed']);
    expect(targets).to.have.length(1);
  });

  it('checks the original target and current focus inside a shadow root', async () => {
    const { cursor, reorder, changes } = recordingHost();
    const editor = { ...row('a'), v: <input aria-label='Draft' /> };
    using view = await TestReact.render(
      <KeyValue.UI items={[editor, row('b')]} cursor={cursor} reorder={reorder} />,
    );
    const host = document.body.appendChild(document.createElement('div'));
    const shadow = host.attachShadow({ mode: 'open' });
    shadow.appendChild(view.container);
    const root = focusRoot(view.container);
    const input = within(root).getByRole('textbox');
    root.addEventListener('keydown', () => input.focus(), { capture: true, once: true });
    expect(down(root)).to.be.false;
    expect(shadow.activeElement).to.equal(input);
    root.addEventListener('keydown', () => root.focus(), { capture: true, once: true });
    expect(down(input)).to.be.false;
    expect(shadow.activeElement).to.equal(root);
    expect(repeatDown(root)).to.be.false;
    expect(down(root)).to.be.true;
    expect(changes).to.eql(['move']);
    host.remove();
  });

  it('yields from accepted pointer-down through release, cancellation or blur', async () => {
    const { cursor, reorder, changes } = recordingHost();
    const items = [row('a'), row('b')];
    using view = await TestReact.render(
      <KeyValue.UI items={items} cursor={cursor} reorder={reorder} />,
    );
    const root = focusRoot(view.container);
    const handle = root.lastElementChild!;
    const win = root.ownerDocument.defaultView!;
    function expectKeyboardResumes() {
      expect(changes).to.be.empty;
      expect(down(root)).to.be.true;
      expect(changes.splice(0)).to.eql(['move']);
    }

    // A click owns the press even when Motion never starts a drag.
    expect(pointer('pointerdown', handle).defaultPrevented).to.be.true;
    expect(down(root)).to.be.false;
    pointer('pointerup', document.body, { pointerId: 2 });
    expect(down(root)).to.be.false;
    pointer('pointerup', document.body);
    expectKeyboardResumes();

    // Cross the threshold, then check both sides of Motion's scheduled start.
    pointer('pointerdown', handle);
    pointer('pointermove', document.body, { clientY: 35 });
    expect(down(root)).to.be.false;
    dragFrame();
    expect(changes).to.eql(['start:b']);
    expect(down(root)).to.be.false;
    pointer('pointercancel', document.body, { clientY: 35 });
    // Physical release restores keyboard ownership before Motion delivers onEnd.
    expect(down(root)).to.be.true;
    dragFrame();
    expect(changes.splice(0)).to.eql(['start:b', 'move', 'end:b']);

    startDrag(handle);
    act(() => win.dispatchEvent(new win.Event('blur')));
    dragFrame();
    expect(changes.splice(0)).to.eql(['start:b', 'end:b']);
    expectKeyboardResumes();

    // With chorded mouse buttons, the last button released need not be the first.
    startDrag(handle);
    pointer('pointerup', document.body, { button: 2 });
    dragFrame();
    expect(changes.splice(0)).to.eql(['start:b', 'end:b']);
    expectKeyboardResumes();
  });

  for (const phase of ['press', 'drag']) {
    it(`remove C during ${phase} → keyboard and a fresh drag work before release`, async () => {
      const { cursor, reorder, changes } = recordingHost();
      let remove!: () => void;
      function Table() {
        const [items, setItems] = useState([row('a'), row('b'), row('c')]);
        remove = () => setItems(items.slice(0, 2));
        return <KeyValue.UI items={items} cursor={cursor} reorder={reorder} />;
      }
      using view = await TestReact.render(<Table />);
      const root = focusRoot(view.container);
      const removed = root.lastElementChild!;
      if (phase === 'drag') startDrag(removed);
      else pointer('pointerdown', removed);
      expect(down(root)).to.be.false;
      expect(changes.splice(0)).to.eql(phase === 'drag' ? ['start:c'] : []);
      act(remove);
      expect(removed.isConnected).to.be.false;
      expect(down(root)).to.be.true;
      expect(changes.splice(0)).to.eql(['move']);

      startDrag(root.lastElementChild!, 2);
      pointer('pointerup', document.body, { pointerId: 2 });
      dragFrame();
      pointer('pointerup', document.body);
      dragFrame();
      expect(changes).to.eql(['start:b', 'end:b']);
    });
  }

  it('a competing primary pointer cannot take over an accepted press', async () => {
    const { cursor, reorder, changes } = recordingHost();
    using view = await TestReact.render(
      <KeyValue.UI items={[row('a'), row('b')]} cursor={cursor} reorder={reorder} />,
    );
    const root = focusRoot(view.container);
    const handle = root.lastElementChild!;
    const pen = { pointerType: 'pen', pointerId: 2 };
    function compete(el: Element) {
      pointer('pointerdown', el, pen);
      pointer('pointermove', document.body, { ...pen, clientY: 60 });
      dragFrame();
      pointer('pointerup', document.body, pen);
      dragFrame();
      expect(down(root)).to.be.false;
      pointer('pointerup', document.body);
      expect(down(root)).to.be.true;
    }

    // The pen cannot activate the mouse's pending drag, even on the same row.
    pointer('pointerdown', handle);
    compete(handle);
    expect(changes.splice(0)).to.eql(['move']);

    // Once active, interference ends B's drag once, without starting A's.
    startDrag(handle);
    compete(root.firstElementChild!);
    expect(changes).to.eql(['start:b', 'end:b', 'move']);
  });

  for (const drag of ['inner', 'outer']) {
    it(`${drag} press → retire the other table’s hold without moving focus`, async () => {
      const { cursor, changes } = recordingHost();
      const events: string[] = [];
      function Table({ name, children }: { name: string; children?: t.ReactNode }) {
        const a = { ...row('a'), v: children };
        const [items, setItems] = useState<t.KeyValue.Item[]>([a, row('b'), row('c')]);
        const reorder: t.KeyValue.Reorder = {
          onStart: () => events.push(`${name}:start`),
          onEnd: () => events.push(`${name}:end`),
          onChange({ next }) {
            events.push(`${name}:${next.map((item) => item.id).join('')}`);
            setItems(next);
          },
        };
        return <KeyValue.UI items={items} cursor={cursor} reorder={reorder} />;
      }
      using view = await TestReact.render(
        <Table name='outer'>
          <Table name='inner' />
        </Table>,
      );
      const outer = cursorRoot(view.container);
      const inner = cursorRoot(outer);
      const root = drag === 'inner' ? outer : inner;
      const keyboard = drag === 'inner' ? 'outer' : 'inner';
      const handle = currentBoundary(drag === 'inner' ? inner : outer);
      act(() => root.focus());
      expect(down(root)).to.be.true;
      expect(events.splice(0)).to.eql([`${keyboard}:bac`]);

      expect(pointer('pointerdown', handle).defaultPrevented).to.be.true;
      expect(document.activeElement).to.equal(root);
      expect(repeatDown(root)).to.be.false;
      pointer('pointermove', document.body, { clientY: 35 });
      dragFrame();
      expect(events.splice(0)).to.eql([`${drag}:start`]);
      expect(repeatDown(root)).to.be.false;
      expect(keydown(root, 'ArrowUp', option).defaultPrevented).to.be.false;
      pointer('pointerup', document.body);
      dragFrame();
      expect(repeatDown(root)).to.be.false;
      expect(events.splice(0)).to.eql([`${drag}:end`]);
      expect(document.activeElement).to.equal(root);
      keyup(root, 'ArrowDown', option);
      expect(down(root)).to.be.true;
      expect(events).to.eql([`${keyboard}:bca`]);

      // A click between repeats retires the hold even without a competing keydown.
      pointer('pointerdown', handle);
      pointer('pointerup', document.body);
      expect(repeatDown(root)).to.be.false;
      expect(changes).to.be.empty;
    });
  }

  it('a sibling press or a nested control leaves the focused table’s hold alone', async () => {
    const { cursor, reorder, changes } = recordingHost();
    const items = [row('a'), row('b')];
    const child = <KeyValue.UI items={items} cursor={cursor} reorder={reorder} />;
    const outerItems = [
      { ...row('a'), v: child },
      { ...row('b'), v: child },
      { ...row('c'), v: <button type='button'>Save</button> },
    ];
    using view = await TestReact.render(
      <KeyValue.UI items={outerItems} cursor={cursor} reorder={reorder} />,
    );
    const outer = cursorRoot(view.container);
    const [first, second] = outer.querySelectorAll<HTMLElement>(cursorRootSelector);
    act(() => first.focus());
    expect(down(first)).to.be.true;
    expect(pointer('pointerdown', currentBoundary(second)).defaultPrevented).to.be.true;
    expect(repeatDown(first)).to.be.true;
    pointer('pointerup', document.body);

    act(() => outer.focus());
    expect(down(outer)).to.be.true;
    const button = within(outer).getByRole('button');
    expect(pointer('pointerdown', button).defaultPrevented).to.be.false;
    pointer('pointerup', button);
    expect(repeatDown(outer)).to.be.true;
    expect(changes).to.eql(['move', 'move', 'move', 'move']);
  });

  it('a shared current item does not lend its shortcut to an enclosing or unfocused table', async () => {
    const { cursor, changes } = recordingHost();
    const innerReorder = { onChange: () => changes.push('inner') };
    const outerReorder = { onChange: () => changes.push('outer') };
    const innerItems = [row('a'), row('b')];
    const nested = <KeyValue.UI items={innerItems} cursor={cursor} reorder={innerReorder} />;
    const items = [{ ...row('a'), v: nested }, row('b')];
    using view = await TestReact.render(
      <KeyValue.UI items={items} cursor={cursor} reorder={outerReorder} />,
    );
    const outer = cursorRoot(view.container);
    const inner = focusRoot(outer);
    expect(down(outer)).to.be.false;
    expect(down(inner)).to.be.true;
    act(() => outer.focus());
    expect(repeatDown(outer)).to.be.false;
    expect(down(outer)).to.be.true;
    expect(changes).to.eql(['inner', 'outer']);
  });
});

function startDrag(handle: Element, pointerId = 1) {
  pointer('pointerdown', handle, { pointerId });
  pointer('pointermove', document.body, { pointerId, clientY: 35 });
  dragFrame();
}

/** Keep row A current and record proposals without adopting them. */
function recordingHost() {
  const changes: string[] = [];
  const cursor = { model: { current: target('a') }, onChange: () => changes.push('cursor') };
  const reorder: t.KeyValue.Reorder = {
    onStart: ({ active }) => changes.push(`start:${active.id}`),
    onChange: () => changes.push('move'),
    onEnd: ({ active }) => changes.push(`end:${active.id}`),
  };
  return { cursor, reorder, changes };
}
