import React from 'react';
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
import { Color } from '../common.ts';
import { KeyValue } from '../mod.ts';
import {
  currentBoundary,
  currentCells,
  currentSelector,
  cursorRoot,
  cursorRootSelector,
  firstBoundary,
  row,
  selectElement,
  target,
} from './u.fixture.cursor.ts';
import { keydown } from './u.fixture.keyboard.ts';

const arrival = '[data-keyvalue-cursor-arrival-cue="true"]';
const cell = '[data-keyvalue-cursor-cell-current="true"]';
const alpha = target('alpha');
const bravo = target('bravo');

/** Host adopts cursor requests; tests move focus and send keys to the real component. */
function Table(props: {
  initial?: t.KeyValue.Cursor.Target;
  arrival?: t.KeyValue.Cursor.Arrival;
  theme?: t.CommonTheme;
  reorder?: t.KeyValue.Reorder;
}) {
  const [model, setModel] = React.useState<t.KeyValue.Cursor.Model>({ current: props.initial });
  return (
    <KeyValue.UI
      items={[row('alpha'), row('bravo')]}
      theme={props.theme}
      reorder={props.reorder}
      cursor={{ model, arrival: props.arrival, onChange: (e) => setModel(e.next) }}
    />
  );
}

describe('KeyValue.UI: cursor affordance', () => {
  DomMock.init({ beforeEach, afterEach });

  for (const mode of ['static', 'reorder', 'value lane'] as const) {
    it(`${mode}: root focus strengthens the current fill → blur restores it`, async () => {
      const lane = mode === 'value lane';
      using res = await TestReact.render(
        <Table
          initial={lane ? KeyValue.Cursor.target(['alpha'], 'value') : bravo}
          reorder={mode === 'reorder' ? { onChange: () => undefined } : undefined}
        />,
        { strict: false },
      );
      const root = cursorRoot(res.container);
      const current = selectElement(root, lane ? cell : currentSelector);
      const blurred = backgroundAlpha(current);
      expect(blurred).to.be.greaterThan(0);
      act(() => root.focus());
      expect(backgroundAlpha(current)).to.be.greaterThan(blurred);
      act(() => root.blur());
      expect(backgroundAlpha(current)).to.equal(blurred);
    });
  }

  it('first focus and cursor entry do not arm a return cue; refocusing with a current row does', async () => {
    using res = await TestReact.render(<Table />, { strict: false });
    const root = cursorRoot(res.container);
    act(() => root.focus());
    expect(hasFocusReturn(root)).to.equal(false);
    keydown(root, 'Enter');
    expect(currentBoundary(root).getAttribute('data-keyvalue-cursor-path')).to.equal('/alpha');
    expect(hasFocusReturn(root)).to.equal(false);
    act(() => root.blur());
    act(() => root.focus());
    expect(hasFocusReturn(root)).to.equal(true);
  });

  for (const mode of ['static', 'reorder'] as const) {
    it(`${mode}: clicking the current row only cues focus when the root regains it`, async () => {
      let changes = 0;
      function Subject() {
        // The child action redraws the same selection, clearing its first-adoption cue.
        const [, redraw] = React.useReducer((n: number) => n + 1, 0);
        const control = <button type='button' onClick={redraw}>Bravo</button>;
        return (
          <KeyValue.UI
            items={[row('alpha'), { ...row('bravo'), v: control }]}
            reorder={mode === 'reorder' ? { onChange: () => undefined } : undefined}
            cursor={{ model: { current: bravo }, onChange: () => changes++ }}
          />
        );
      }
      using res = await TestReact.render(<Subject />, { strict: false });
      const root = cursorRoot(res.container);
      const control = selectElement(root, 'button');
      const remembered = currentBoundary(root);
      const { key } = currentCells(root);
      const clickRow = () => act(() => DomMock.Mouse.click(key));
      let focusCount = 0;
      root.addEventListener('focus', () => focusCount++);

      act(() => control.focus());
      act(() => DomMock.Mouse.click(control));
      expect(document.activeElement).to.equal(control);
      expect(hasFocusReturn(root)).to.equal(false);
      expect(root.querySelector(arrival)).to.equal(null);

      clickRow();
      expect(document.activeElement).to.equal(root);
      expect(hasFocusReturn(root)).to.equal(true);
      expect(root.querySelector(arrival)).to.equal(null);
      clickRow();
      expect(focusCount).to.equal(1);
      expect(currentBoundary(root)).to.equal(remembered);
      expect(root.querySelector(arrival)).to.equal(null);

      act(() => control.focus());
      expect(hasFocusReturn(root)).to.equal(false);
      clickRow();
      expect(focusCount).to.equal(2);
      expect(hasFocusReturn(root)).to.equal(true);
      expect(changes).to.equal(0);
    });
  }

  it('two tables redraw → only the focused root keeps the stronger fill', async () => {
    const Pair = () => {
      const [, redraw] = React.useReducer((n: number) => n + 1, 0);
      return (
        <>
          <Table initial={alpha} />
          <Table initial={alpha} />
          <button type='button' onClick={redraw}>redraw</button>
        </>
      );
    };
    using res = await TestReact.render(<Pair />, { strict: false });
    const [first, second] = res.container.querySelectorAll<HTMLElement>(currentSelector);
    const blurred = backgroundAlpha(second);
    act(() => cursorRoot(res.container).focus());
    const focused = backgroundAlpha(first);
    expect(focused).to.be.greaterThan(blurred);
    act(() => DomMock.Mouse.click(selectElement(res.container, 'button')));
    const [a, b] = res.container.querySelectorAll<HTMLElement>(currentSelector);
    expect(backgroundAlpha(a)).to.equal(focused);
    expect(backgroundAlpha(b)).to.equal(blurred);
  });

  it('nested tables → only the focused root paints its own current row', async () => {
    const action = <button type='button'>Child action</button>;
    const child = (navigable: boolean) => (
      <KeyValue.UI
        items={[{ ...row('alpha'), v: action }]}
        cursor={{ model: { current: alpha }, onChange: navigable ? () => {} : undefined }}
      />
    );
    using res = await TestReact.render(
      <KeyValue.UI
        items={[
          row('bravo'),
          { ...row('nested'), v: child(true) },
          { ...row('read-only'), v: child(false) },
        ]}
        cursor={{ model: { current: bravo }, onChange() {} }}
      />,
      { strict: false },
    );
    const [parent, nested] = res.container.querySelectorAll<HTMLElement>(cursorRootSelector);
    const [outerRow, innerRow, readOnlyRow] = parent.querySelectorAll<HTMLElement>(currentSelector);
    const remembered = background(outerRow);
    expect([innerRow, readOnlyRow].map(background)).to.eql([remembered, remembered]);

    act(() => parent.focus());
    const active = background(outerRow);
    expect(active).not.to.equal(remembered);
    expect([innerRow, readOnlyRow].map(background)).to.eql([remembered, remembered]);

    act(() => nested.focus());
    expect([outerRow, innerRow, readOnlyRow].map(background)).to.eql([
      remembered,
      active,
      remembered,
    ]);
    const control = selectElement(nested, 'button');
    act(() => control.focus());
    expect(document.activeElement).to.equal(control);
    expect([outerRow, innerRow, readOnlyRow].map(background)).to.eql([
      remembered,
      remembered,
      remembered,
    ]);
  });

  it('shadow-root redraw → preserve focused fill and restore the remembered fill on blur', async () => {
    using host = await TestReact.render(null);
    // The DOM mock lets React refocus this non-focusable shadow host during commit.
    host.container.focus = () => {};
    const shadow = host.container.attachShadow({ mode: 'open' });
    using res = await TestReact.render(<Table initial={alpha} />, { strict: false });
    shadow.append(res.container);
    const root = cursorRoot(res.container);
    const remembered = background(currentBoundary(root));
    act(() => root.focus());
    expect(shadow.activeElement).to.equal(root);
    const active = background(currentBoundary(root));
    expect(active).not.to.equal(remembered);

    keydown(root, 'ArrowDown', { composed: true });
    expect(shadow.activeElement).to.equal(root);
    const current = currentBoundary(root);
    expect(current.getAttribute('data-keyvalue-cursor-path')).to.equal('/bravo');
    expect(background(current)).to.equal(active);
    act(() => root.blur());
    expect(background(current)).to.equal(remembered);
  });

  for (const theme of ['Light', 'Dark'] as const) {
    it(`${theme}: remembered row stays neutral → root focus uses the halo blue`, async () => {
      using res = await TestReact.render(<Table theme={theme} initial={alpha} />, {
        strict: false,
      });
      const root = cursorRoot(res.container);
      const current = currentBoundary(root);
      const remembered = background(current);
      const opaque = (fill: string) => Color.alpha(fill as t.Color.Rgba, 1);
      expect(opaque(remembered)).to.equal(Color.alpha(Color.theme(theme).fg, 1));
      act(() => root.focus());
      expect(opaque(background(current))).to.equal(Color.alpha(Color.BLUE, 1));
      act(() => root.blur());
      expect(background(current)).to.equal(remembered);
    });

    it(`${theme}: current row → settled fill and stronger arrival cue on the same shell`, async () => {
      using res = await TestReact.render(<Table theme={theme} initial={alpha} />, {
        strict: false,
      });
      const cue = expectCue(res.container, '/alpha:atom', 'first-adoption');
      const settled = backgroundAlpha(cue);
      expect(settled).to.be.greaterThan(0);
      expect(arrivalAlpha(cue)).to.be.greaterThan(settled);
      expect(cue.style.backgroundImage).to.include('linear-gradient(');
    });
  }

  it('unresolved target → first resolvable target receives the first-adoption cue', async () => {
    const Resolve = () => {
      const [current, setCurrent] = React.useState(target('missing'));
      return (
        <>
          <KeyValue.UI items={[row('alpha')]} cursor={{ model: { current } }} />
          <button type='button' onClick={() => setCurrent(alpha)}>resolve</button>
        </>
      );
    };
    using res = await TestReact.render(<Resolve />, { strict: false });
    expect(res.container.querySelector(currentSelector)).to.equal(null);
    expect(res.container.querySelector(arrival)).to.equal(null);
    act(() => DomMock.Mouse.click(selectElement(res.container, 'button')));
    expectCue(res.container, '/alpha:atom', 'first-adoption');
  });

  it('first entry → strong cue; redraw → no replay; move or re-entry → softer cue', async () => {
    const Redraw = () => {
      const [, redraw] = React.useReducer((n: number) => n + 1, 0);
      return (
        <>
          <Table theme='Dark' />
          <button type='button' onClick={redraw}>redraw</button>
        </>
      );
    };
    using res = await TestReact.render(<Redraw />, { strict: false });
    const root = cursorRoot(res.container);
    const enter = () => act(() => DomMock.Mouse.click(firstBoundary(root), { altKey: true }));
    expect(root.querySelector(arrival)).to.equal(null);
    enter();
    const strong = arrivalAlpha(expectCue(root, '/alpha:atom', 'first-adoption'));
    act(() => DomMock.Mouse.click(selectElement(res.container, 'button')));
    expect(currentBoundary(root).getAttribute('data-keyvalue-cursor-path')).to.equal('/alpha');
    expect(root.querySelector(arrival)).to.equal(null);

    keydown(root, 'ArrowDown');
    const soft = arrivalAlpha(expectCue(root, '/bravo:atom', 'target-change'));
    expect(soft).to.be.greaterThan(0).and.lessThan(strong);
    keydown(root, 'Escape');
    expect(root.querySelector(currentSelector)).to.equal(null);
    enter();
    const readopted = arrivalAlpha(expectCue(root, '/alpha:atom', 'target-change'));
    expect(readopted).to.be.greaterThan(0).and.lessThan(strong);
  });

  it('arrival disabled → cursor still moves without a flash', async () => {
    using res = await TestReact.render(<Table initial={alpha} arrival={false} />, {
      strict: false,
    });
    const root = cursorRoot(res.container);
    expect(currentBoundary(root).getAttribute('data-keyvalue-cursor-path')).to.equal('/alpha');
    expect(root.querySelector(arrival)).to.equal(null);
    keydown(root, 'ArrowDown');
    expect(currentBoundary(root).getAttribute('data-keyvalue-cursor-path')).to.equal('/bravo');
    expect(root.querySelector(arrival)).to.equal(null);
  });

  it('reorder → first adoption paints the current shell', async () => {
    using res = await TestReact.render(
      <Table initial={bravo} reorder={{ onChange: () => undefined }} />,
      { strict: false },
    );
    expectCue(res.container, '/bravo:atom', 'first-adoption');
  });

  it('value → key on the same row changes the arrival animation without remounting', async () => {
    using res = await TestReact.render(<Table initial={alpha} />, { strict: false });
    const root = cursorRoot(res.container);
    const current = expectCue(root, '/alpha:atom', 'first-adoption');
    keydown(root, 'ArrowRight', { altKey: true });
    const valueCue = expectCue(root, '/alpha:value', 'target-change');
    expect(valueCue).to.equal(current);
    expect(valueCue.style.animation).to.match(/\bkeyvalue-cursor-arrival-cue-value\b/);
    keydown(root, 'ArrowLeft', { altKey: true });
    const keyCue = expectCue(root, '/alpha:key', 'target-change');
    expect(keyCue).to.equal(current);
    expect(keyCue.style.animation).to.match(/\bkeyvalue-cursor-arrival-cue-key\b/);
  });
});

function hasFocusReturn(root: HTMLElement) {
  return root.hasAttribute('data-keyvalue-focus-return');
}

function expectCue(root: HTMLElement, key: string, kind: 'first-adoption' | 'target-change') {
  const cue = currentBoundary(root);
  expect([...root.querySelectorAll(currentSelector)]).to.eql([cue]);
  expect([...root.querySelectorAll(arrival)]).to.eql([cue]);
  const path = cue.getAttribute('data-keyvalue-cursor-path');
  const lane = cue.getAttribute('data-keyvalue-cursor-current-part') ?? 'atom';
  expect(`${path}:${lane}`).to.equal(key);
  expect(cue.getAttribute('data-keyvalue-cursor-arrival-key')).to.equal(key);
  expect(cue.getAttribute('data-keyvalue-cursor-arrival-kind')).to.equal(kind);
  return cue;
}

function arrivalAlpha(el: HTMLElement) {
  return colorAlpha(el.style.getPropertyValue('--sys-keyvalue-cursor-arrival-fill'));
}

function background(el: HTMLElement) {
  return el.ownerDocument.defaultView!.getComputedStyle(el).backgroundColor;
}

function backgroundAlpha(el: HTMLElement) {
  return colorAlpha(background(el));
}

function colorAlpha(value: string) {
  if (!value || value === 'transparent') return 0;
  if (!value.startsWith('rgba(')) return 1;
  return Number(value.slice(5, -1).split(',')[3]);
}
