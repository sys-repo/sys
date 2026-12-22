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
import { Color, CssVar, DataAttr } from '../common.ts';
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

const arrival = `[${DataAttr.arrivalCue}="true"]`;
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

  for (const mode of ['static', 'reorder'] as const) {
    it(`${mode}: root focus strengthens the current fill → blur restores it`, async () => {
      const reorder = mode === 'reorder' ? { onChange() {} } : undefined;
      using res = await TestReact.render(
        <Table initial={bravo} reorder={reorder} />,
        { strict: false },
      );
      const root = cursorRoot(res.container);
      const current = currentBoundary(root);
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
    expect(currentBoundary(root).getAttribute(DataAttr.cursorPath)).to.equal('/alpha');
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

  for (const mode of ['static', 'projection', 'reorder'] as const) {
    it(`${mode}: focus requests one item → only adoption strengthens its fill`, async () => {
      const changes: t.KeyValue.Cursor.Change[] = [];
      const initial = { current: alpha };
      let adopt!: (model: t.KeyValue.Cursor.Model) => void;
      let actions = 0;
      const items = [row('alpha'), {
        id: 'bravo',
        k: <a href='/label'>Label</a>,
        v: <button type='button' onClick={() => actions++}>Save</button>,
      }];
      function Subject() {
        const [model, setModel] = React.useState<t.KeyValue.Cursor.Model>(initial);
        adopt = setModel;
        return (
          <KeyValue.UI
            items={items}
            animation={mode === 'projection'}
            reorder={mode === 'reorder' ? { onChange() {} } : undefined}
            cursor={{ model, onChange: (e) => changes.push(e) }}
          />
        );
      }
      using res = await TestReact.render(<Subject />);
      const root = cursorRoot(res.container);
      const label = selectElement(root, 'a');
      const save = selectElement(root, 'button');
      const remembered = background(currentBoundary(root));
      act(() => root.focus());
      const active = background(currentBoundary(root));
      act(() => label.focus());
      expect(document.activeElement).to.equal(label);
      expect(changes).to.eql([{
        reason: 'cursor:entry',
        entry: 'focus',
        previous: initial,
        next: { current: bravo },
        target: bravo,
        command: { name: 'cursor:set', payload: { target: bravo } },
      }]);
      expect(changes[0].previous).to.equal(initial);
      expect(background(currentBoundary(root))).to.equal(remembered);
      expect(currentBoundary(root).contains(label)).to.be.false;

      act(() => adopt(changes[0].next));
      expect(document.activeElement).to.equal(label);
      expect(background(expectCue(root, '/bravo', 'target-change'))).to.equal(active);
      act(() => adopt({ current: bravo }));
      expect(background(currentBoundary(root))).to.equal(active);
      act(() => save.focus());
      expect(document.activeElement).to.equal(save);
      expect(actions).to.equal(0);
      expect(changes).to.have.length(1);
      expect(root.querySelector(arrival)).to.equal(null);
      expect(background(currentBoundary(root))).to.equal(active);
      act(() => save.blur());
      expect(background(currentBoundary(root))).to.equal(remembered);

      act(() => save.focus());
      expect(keydown(save, 'Escape').defaultPrevented).to.be.true;
      expect(document.activeElement).to.equal(root);
      expect(background(currentBoundary(root))).to.equal(active);
      expect(root.querySelector(arrival)).to.equal(null);
      expect(root.style.animationName).to.equal('none');
      expect(actions).to.equal(0);
      expect(changes).to.have.length(1);
      act(() => root.blur());
      expect(root.style.animationName).to.equal('');
      expect(background(currentBoundary(root))).to.equal(remembered);
    });
  }

  it('nested tables → only the focused table paints its own current row', async () => {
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
      active,
      remembered,
    ]);
    act(() => selectElement(readOnlyRow, 'button').focus());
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
    expect(current.getAttribute(DataAttr.cursorPath)).to.equal('/bravo');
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
      const cue = expectCue(res.container, '/alpha', 'first-adoption');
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
    expectCue(res.container, '/alpha', 'first-adoption');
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
    const strong = arrivalAlpha(expectCue(root, '/alpha', 'first-adoption'));
    act(() => DomMock.Mouse.click(selectElement(res.container, 'button')));
    expect(currentBoundary(root).getAttribute(DataAttr.cursorPath)).to.equal('/alpha');
    expect(root.querySelector(arrival)).to.equal(null);

    keydown(root, 'ArrowDown');
    const soft = arrivalAlpha(expectCue(root, '/bravo', 'target-change'));
    expect(soft).to.be.greaterThan(0).and.lessThan(strong);
    keydown(root, 'Escape');
    expect(root.querySelector(currentSelector)).to.equal(null);
    enter();
    const readopted = arrivalAlpha(expectCue(root, '/alpha', 'target-change'));
    expect(readopted).to.be.greaterThan(0).and.lessThan(strong);
  });

  it('arrival disabled → cursor still moves without a flash', async () => {
    using res = await TestReact.render(<Table initial={alpha} arrival={false} />, {
      strict: false,
    });
    const root = cursorRoot(res.container);
    expect(currentBoundary(root).getAttribute(DataAttr.cursorPath)).to.equal('/alpha');
    expect(root.querySelector(arrival)).to.equal(null);
    keydown(root, 'ArrowDown');
    expect(currentBoundary(root).getAttribute(DataAttr.cursorPath)).to.equal('/bravo');
    expect(root.querySelector(arrival)).to.equal(null);
  });

  it('reorder → first adoption paints the current shell', async () => {
    using res = await TestReact.render(
      <Table initial={bravo} reorder={{ onChange: () => undefined }} />,
      { strict: false },
    );
    expectCue(res.container, '/bravo', 'first-adoption');
  });

  it('a saved cell target cannot highlight a row or trigger arrival', async () => {
    const stale = { path: ['alpha'], part: 'key' };
    using res = await TestReact.render(<Table initial={stale} />);
    const root = cursorRoot(res.container);
    act(() => root.focus());
    expect(root.querySelector(currentSelector)).to.be.null;
    expect(root.querySelector(arrival)).to.be.null;
  });
});

function hasFocusReturn(root: HTMLElement) {
  return root.hasAttribute(DataAttr.focusReturn);
}

function expectCue(root: HTMLElement, key: string, kind: 'first-adoption' | 'target-change') {
  const cue = currentBoundary(root);
  expect([...root.querySelectorAll(currentSelector)]).to.eql([cue]);
  expect([...root.querySelectorAll(arrival)]).to.eql([cue]);
  expect(cue.getAttribute(DataAttr.cursorPath)).to.equal(key);
  expect(cue.getAttribute(DataAttr.arrivalKey)).to.equal(key);
  expect(cue.getAttribute(DataAttr.arrivalKind)).to.equal(kind);
  return cue;
}

function arrivalAlpha(el: HTMLElement) {
  return colorAlpha(el.style.getPropertyValue(CssVar.arrivalFill));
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
