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
import { KeyValue } from '../mod.ts';
import {
  currentBoundary,
  currentSelector,
  cursorRoot,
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
  items?: t.KeyValue.Item[];
}) {
  const [model, setModel] = React.useState<t.KeyValue.Cursor.Model>({ current: props.initial });
  return (
    <KeyValue.UI
      items={props.items ?? [row('alpha'), row('bravo')]}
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

  it('keyboard focus returns to the root → the ring gets ink and the row stays current', async () => {
    const items = [row('alpha'), { ...row('bravo'), v: <a href='#bravo'>Bravo</a> }];
    using res = await TestReact.render(<Table items={items} />, { strict: false });
    const root = cursorRoot(res.container);
    const link = selectElement(root, 'a');
    const returnInk = () => root.style.getPropertyValue('--sys-keyvalue-focus-return-accent');
    // The mock has no input-modality heuristic. Exercise the browser's two focus-visible answers.
    let keyboard = true;
    const element: { matches(selector: string): boolean } = root;
    const matches = root.matches.bind(root);
    element.matches = (selector) => selector === ':focus-visible' ? keyboard : matches(selector);

    act(() => root.focus());
    keydown(root, 'Enter');
    keydown(root, 'ArrowDown');
    expect(returnInk()).to.equal('');
    const remembered = currentBoundary(root);
    const focused = backgroundAlpha(remembered);

    act(() => link.focus());
    expect(document.activeElement).to.equal(link);
    const blurred = backgroundAlpha(remembered);
    expect(blurred).to.be.lessThan(focused);
    expect(returnInk()).to.equal('');
    keyboard = false;
    act(() => root.focus());
    expect(returnInk()).to.equal('');

    act(() => link.focus());
    keyboard = true;
    act(() => root.focus());
    expect(returnInk()).to.equal('var(--sys-keyvalue-focus-accent)');
    expect(document.activeElement).to.equal(root);
    expect(currentBoundary(root)).to.equal(remembered);
    expect(backgroundAlpha(remembered)).to.equal(focused);
    act(() => link.focus());
    expect(returnInk()).to.equal('');
    expect(backgroundAlpha(remembered)).to.equal(blurred);
  });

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

  for (const theme of ['Light', 'Dark'] as const) {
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

function backgroundAlpha(el: HTMLElement) {
  return colorAlpha(el.ownerDocument.defaultView!.getComputedStyle(el).backgroundColor);
}

function colorAlpha(value: string) {
  if (!value || value === 'transparent') return 0;
  if (!value.startsWith('rgba(')) return 1;
  return Number(value.slice(5, -1).split(',')[3]);
}
