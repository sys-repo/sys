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
  firstChild,
  focusRoot,
  row,
  target,
} from './u.fixture.cursor.ts';
import { keydown } from './u.fixture.keyboard.ts';
import { dragFrame, pointer } from './u.fixture.reorder.ts';

const option = { altKey: true };
const down = (el: EventTarget) => keydown(el, 'ArrowDown', option).defaultPrevented;

describe('KeyValue.UI: keyboard reorder', () => {
  DomMock.init({ beforeEach, afterEach });

  it('host refusal → retry the same swap; adoption → move from the new order', async () => {
    const a = row('a');
    const b = row('b');
    const hr = { kind: 'hr' } as const;
    const initial = [a, hr, b];
    const proposals: t.KeyValue.Item[][] = [];
    const events: string[] = [];
    let adopt = false;
    const cursor: t.KeyValue.Cursor.Props = {
      entry: false,
      model: { current: target('a') },
      onChange: () => events.push('cursor'),
    };
    function Table() {
      const [items, setItems] = useState<t.KeyValue.Item[]>(initial);
      const reorder: t.KeyValue.Reorder = {
        // The row IDs are swapped, and the divider has no cursor ID.
        getItemId: (item) => item === a ? 'b' : item === b ? 'a' : 'line',
        onStart: () => events.push('start'),
        onEnd: () => events.push('end'),
        onChange({ next }) {
          proposals.push(next);
          if (adopt) setItems(next);
        },
      };
      return <KeyValue.UI items={items} cursor={cursor} reorder={reorder} />;
    }
    using view = await TestReact.render(<Table />);
    const root = focusRoot(view.container);
    const current = currentBoundary(root);
    function press(key: 'ArrowUp' | 'ArrowDown') {
      expect(keydown(root, key, option).defaultPrevented).to.be.true;
      return proposals.splice(0);
    }

    expect(press('ArrowUp')).to.eql([]);
    expect(press('ArrowDown')).to.eql([[hr, a, b]]);
    expect(root.firstElementChild).to.equal(current);

    adopt = true;
    expect(press('ArrowDown')).to.eql([[hr, a, b]]);
    expect(press('ArrowDown')).to.eql([[hr, b, a]]);
    expect(press('ArrowDown')).to.eql([]);
    expect(root.lastElementChild).to.equal(current);
    expect(press('ArrowUp')).to.eql([[hr, a, b]]);
    expect(currentBoundary(root)).to.equal(current);
    expect(document.activeElement).to.equal(root);
    expect(events).to.be.empty;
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
    keydown(root, 'ArrowDown', { ...option, repeat: true });
    expect(changes).to.be.empty;
    expect(down(root)).to.be.true;
    expect(changes).to.eql(['move']);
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
