import {
  act,
  afterAll,
  beforeAll,
  describe,
  DomMock,
  expect,
  it,
  Schedule,
  type t,
  TestReact,
} from '../../../-test.ts';
import { createDebugSignals } from '../-spec/-SPEC.Debug.tsx';
import { Root } from '../-spec/-ui.Root.tsx';
import { DataAttr, Keyboard } from '../common.ts';
import { currentBoundary, cursorRoot, focusRoot, row } from './u.fixture.cursor.ts';
import { keydown, keyup, pressOptionEnter as press } from './u.fixture.keyboard.ts';

describe('KeyValue spec UI: HR insertion', () => {
  DomMock.init({ beforeAll, afterAll });

  it('Option+Enter enters once → only a fresh press inserts after adoption', async () => {
    using ctx = await renderRoot({ items: [row('alpha'), row('bravo')] });
    const root = focusRoot(ctx.container);
    const first = keydown(root, 'Enter', { altKey: true });
    await Schedule.micro();
    expect(first.defaultPrevented).to.be.true;
    expect(ctx.model().current?.path).to.eql(['alpha']);
    expect(ctx.ids()).to.eql(['alpha', 'bravo']);
    act(() => ctx.redraw());
    keydown(root, 'Enter', { altKey: true, repeat: true });
    keyup(root, 'Enter', { altKey: true });
    expect(ctx.ids()).to.eql(['alpha', 'bravo']);
    expect(press(root).defaultPrevented).to.be.true;
    expect(ctx.ids()).to.eql(['alpha', 'inserted:hr:1', 'bravo']);
  });

  it('in a shadow tree, entry and insertion yield to the original control', async () => {
    const v = (
      <>
        <button type='button'>Action</button>
        <span tabIndex={-1}>Details</span>
      </>
    );
    const items = [{ id: 'alpha', k: 'A', v }, row('bravo')];
    using host = await TestReact.render(null);
    const shadow = host.container.attachShadow({ mode: 'open' });
    using ctx = await renderRoot({ items, current: 'alpha' });
    shadow.appendChild(ctx.container);
    const root = cursorRoot(ctx.container);
    const controls = root.querySelectorAll<HTMLElement>('button, [tabindex="-1"]');
    expect(controls).to.have.length(2);
    for (const control of controls) {
      act(() => control.focus());
      expect(shadow.activeElement).to.equal(control);
      expect(press(control).defaultPrevented).to.be.false;
      expect(shadow.activeElement).to.equal(control);
      expect(ctx.ids()).to.eql(['alpha', 'bravo']);
    }
    using external = await TestReact.render(<input />);
    const outside = external.container.querySelector('input')!;
    act(() => outside.focus());
    expect(press(outside).defaultPrevented).to.be.false;
    expect(document.activeElement).to.equal(outside);
    act(() => outside.blur());
    expect(press(document.body).defaultPrevented).to.be.true;
    expect(shadow.activeElement).to.equal(root);
    expect(ctx.ids()).to.eql(['alpha', 'bravo']);
    expect(press(root).defaultPrevented).to.be.true;
    expect(ctx.ids()).to.eql(['alpha', 'inserted:hr:1', 'bravo']);
  });

  it('moving focus during capture cannot turn a descendant key into insertion', async () => {
    const items = [{ id: 'alpha', k: <button type='button'>Action</button> }];
    using ctx = await renderRoot({ items, current: 'alpha' });
    const root = cursorRoot(ctx.container);
    const button = root.querySelector('button')!;
    act(() => button.focus());
    const view = root.ownerDocument.defaultView!;
    view.addEventListener('keydown', () => root.focus(), { capture: true, once: true });
    expect(press(button).defaultPrevented).to.be.false;
    expect(document.activeElement).to.equal(root);
    expect(ctx.ids()).to.eql(['alpha']);
  });

  it('enabling host entry during a held chord does not replay it', async () => {
    Keyboard.Monitor.start();
    keydown(document.body, 'Enter', { altKey: true });
    using ctx = await renderRoot({ items: [row('alpha')] });
    keyup(document.body, 'Enter', { altKey: true });
    expect(ctx.model().current).to.equal(undefined);
    expect(document.activeElement).to.equal(document.body);
    expect(press(document.body).defaultPrevented).to.be.true;
    expect(ctx.model().current?.path).to.eql(['alpha']);
    expect(ctx.ids()).to.eql(['alpha']);
  });

  it('a claimed or composing chord cannot insert', async () => {
    using ctx = await renderRoot({ items: [row('alpha')], current: 'alpha' });
    const root = focusRoot(ctx.container);
    const claimed = DomMock.Keyboard.keydownEvent('Enter', {
      altKey: true,
      cancelable: true,
      bubbles: true,
    });
    claimed.preventDefault();
    act(() => root.dispatchEvent(claimed));
    keyup(root, 'Enter', { altKey: true });
    expect(ctx.ids()).to.eql(['alpha']);
    expect(press(root, { isComposing: true }).defaultPrevented).to.be.false;
    expect(ctx.ids()).to.eql(['alpha']);
  });

  it('skips IDs used inside groups → a second press cannot add an adjacent divider', async () => {
    const group: t.KeyValue.Item.Group = {
      id: 'group',
      kind: 'group',
      items: [{ id: 'inserted:hr:1', kind: 'hr' }],
    };
    using ctx = await renderRoot({ items: [row('alpha'), group], current: 'alpha' });
    const root = ctx.focus();
    expect(press(root).defaultPrevented).to.be.true;
    expect(press(root).defaultPrevented).to.be.false;
    expect(ctx.ids()).to.eql(['alpha', 'inserted:hr:2', 'group']);
  });

  it('does not insert adjacent to an existing current hr', async () => {
    using ctx = await renderRoot({
      items: [
        { id: 'alpha', k: 'alpha' },
        { id: 'cut', kind: 'hr' },
        { id: 'bravo', k: 'bravo' },
      ],
      current: 'cut',
    });

    const event = press(ctx.focus());

    expect(event.defaultPrevented).to.eql(false);
    expect(ctx.ids()).to.eql(['alpha', 'cut', 'bravo']);
  });
});

async function renderRoot(args: {
  readonly items: t.KeyValue.Item[];
  readonly current?: string;
}) {
  const debug = createDebugSignals();
  const p = debug.props;
  p.cursor.value = true;
  p.items.value = args.items;
  p.cursorModel.value = args.current ? { current: { path: [args.current] } } : {};

  const res = await TestReact.render(<Root debug={debug} />, { strict: false });
  await Schedule.micro();
  return {
    container: res.container,
    model: () => p.cursorModel.value,
    redraw() {
      p.cursorModel.value = { ...p.cursorModel.value };
    },
    focus() {
      const root = focusRoot(res.container);
      expect(currentBoundary(root).getAttribute(DataAttr.cursorPath)).to.eql(
        `/${args.current}`,
      );
      return root;
    },
    ids: () => p.items.value?.map((item) => item.id),
    [Symbol.dispose]: () => res.dispose(),
  };
}
