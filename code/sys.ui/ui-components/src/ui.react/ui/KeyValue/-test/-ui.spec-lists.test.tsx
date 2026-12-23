import {
  act,
  afterAll,
  beforeAll,
  describe,
  DomMock,
  expect,
  hostFixture,
  it,
  Schedule,
  storageFixture,
  TestReact,
  within,
} from '../../../-test.ts';
import { D, DataAttr, Signal, type t } from '../common.ts';
import { Root } from '../-spec/-ui.Root.tsx';
import { currentBoundary, cursorRoot } from './u.fixture.cursor.ts';
import { SAMPLE } from '../-spec/-u.sample.items.tsx';
import { createDebugSignals, Debug } from '../-spec/-SPEC.Debug.tsx';
import { keydown, keyup } from './u.fixture.keyboard.ts';

const storageKey = `dev:${D.displayName}`;
const ids = (items?: readonly t.KeyValue.Item[]) => items?.map((item) => item.id);

describe('KeyValue spec UI: sample and motion lists', () => {
  let storage: ReturnType<typeof storageFixture>;
  beforeAll(() => void (storage = storageFixture()));
  afterAll(async () => {
    storage[Symbol.dispose]();
    await DomMock.unpolyfill();
  });

  it('select, reselect, reset → restore sample items and remember the choice', async () => {
    storage.seed(storageKey, { sample: 'comprehensive' });
    const debug = createDebugSignals();
    const p = debug.props;
    using host = await hostFixture();
    using _attachment = debug.attach(host.ctx, {});
    using res = await TestReact.render(<Debug debug={debug} />);
    const button = buttons(res.container);
    const none = button('None');
    const simple = button('Simple');
    const comprehensive = button('Comprehensive');
    const simpleIds = ids(SAMPLE.items('simple'));

    expect(pressed(comprehensive)).to.equal('true');
    await click(simple);
    expect(pressed(simple)).to.equal('true');
    expect(pressed(comprehensive)).to.equal('false');
    expect(storage.read(storageKey)).to.have.property('sample', 'simple');
    expect(createDebugSignals().props.sample.value).to.equal('simple');
    expect(ids(p.items.value)).to.eql(simpleIds);

    await update(() => {
      p.items.value = p.items.value?.slice().reverse();
      pressEnter(simple);
    });
    expect(ids(p.items.value)).to.eql(simpleIds);

    await click(none);
    expect(pressed(none)).to.equal('true');
    expect(pressed(simple)).to.equal('false');
    expect(p.items.value).to.equal(undefined);
    expect(storage.read(storageKey)).not.to.have.property('sample');
    expect(createDebugSignals().props.sample.value).to.equal(undefined);

    await click(button('(reset)'));
    expect(pressed(comprehensive)).to.equal('true');
    expect(ids(p.items.value)).to.eql(ids(SAMPLE.items('comprehensive')));
  });

  it('Comprehensive: label and counter keep one location and edited state through reversal', async () => {
    storage.seed(storageKey, {
      sample: 'comprehensive',
      cursor: true,
      enabled: true,
      reorder: true,
    });
    const debug = createDebugSignals();
    using res = await TestReact.render(<Sample debug={debug} />);
    const root = cursorRoot(res.container);
    const view = within(root);
    const label = view.getByText('counter');
    const counter = view.getByRole('spinbutton', { name: 'Comprehensive counter' });
    expect(label.tabIndex).to.equal(0);
    expect(counter.tabIndex).to.equal(0);

    await update(() => label.focus());
    expect(document.activeElement).to.equal(label);
    expect(currentBoundary(root).contains(label)).to.be.true;
    const model = debug.props.cursorModel.value;
    expect(keydown(label, 'Tab').defaultPrevented).to.be.false;
    await update(() => counter.focus());
    expect(document.activeElement).to.equal(counter);
    expect(currentBoundary(root).contains(counter)).to.be.true;
    expect(debug.props.cursorModel.value).to.equal(model);

    keydown(counter, 'ArrowUp');
    expect(counter.getAttribute('aria-valuenow')).to.equal('43');
    expect(document.activeElement).to.equal(counter);
    keydown(counter, 'Escape');
    expect(document.activeElement).to.equal(root);
    expect(debug.props.cursorModel.value).to.equal(model);

    const current = currentBoundary(root);
    const rows = Array.from(root.children);
    const start = rows.indexOf(current);
    const item = debug.props.items.value![start];
    expect(item.id).to.equal(model.current?.path[0]);
    async function move(key: 'ArrowUp' | 'ArrowDown', offset: number, repeat = false) {
      await update(() => {
        const event = reorderKeydown(root, key, repeat);
        expect(event.defaultPrevented).to.be.true;
      });
      expect(debug.props.items.value![start + offset]).to.equal(item);
      expect(root.children[start + offset]).to.equal(current);
      expect(currentBoundary(root)).to.equal(current);
      expect(root.querySelector(`[${DataAttr.arrivalCue}="true"]`)).to.be.null;
      expect(current.contains(label)).to.be.true;
      expect(current.contains(counter)).to.be.true;
      expect(counter.getAttribute('aria-valuenow')).to.equal('43');
      expect(debug.props.cursorModel.value).to.equal(model);
      expect(document.activeElement).to.equal(root);
    }
    await move('ArrowUp', -1);
    await move('ArrowUp', -2, true);
    await move('ArrowDown', -1);
    keyup(root, 'ArrowUp', { altKey: true });
    await move('ArrowDown', 0, true);
    keyup(root, 'ArrowDown', { altKey: true });
    expect(Array.from(root.children)).to.eql(rows);
  });

  it('Links starts on Charlie → both Charlie links share one cursor location', async () => {
    storage.seed(storageKey, { sample: 'links', cursor: true, enabled: true });
    const debug = createDebugSignals();
    using res = await TestReact.render(<Sample debug={debug} />);
    const root = cursorRoot(res.container);
    const links = within(root).getAllByRole('link').slice(0, 4);
    expect(links.map((el) => el.textContent)).to.eql(['A', 'C1', 'C2', 'E']);
    const [alpha, c1, c2, echo] = links;
    async function focus(link: HTMLElement) {
      await update(() => link.focus());
      expect(document.activeElement).to.equal(link);
      expect(currentBoundary(root).contains(link)).to.be.true;
    }
    expect(currentBoundary(root).textContent).to.include('Charlie');
    await focus(alpha);
    await focus(c1);
    const model = debug.props.cursorModel.value;
    expect(keydown(c1, 'Tab').defaultPrevented).to.be.false;
    await focus(c2);
    expect(debug.props.cursorModel.value).to.equal(model);

    await update(() => keydown(c2, 'ArrowDown'));
    expect(currentBoundary(root).textContent).to.include('Delta');
    expect(document.activeElement).to.equal(root);
    await update(() => keydown(root, 'Tab', { shiftKey: true }));
    expect(document.activeElement).to.equal(c2);
    expect(currentBoundary(root).textContent).to.include('Charlie');
    await focus(echo);
  });

  it('Links: Foxtrot owns its arrows → Esc resumes browsing without resetting the count', async () => {
    storage.seed(storageKey, { sample: 'links', cursor: true, enabled: true });
    const debug = createDebugSignals();
    using res = await TestReact.render(<Root debug={debug} />);
    const root = cursorRoot(res.container);
    const view = within(root);
    const echo = view.getByRole('link', { name: 'E' });
    const counter = view.getByRole('spinbutton', { name: 'Foxtrot counter' });
    expect(counter.tabIndex).to.equal(0);
    expect(counter.getAttribute('aria-valuenow')).to.equal('42');

    await act(() => echo.focus());
    keydown(echo, 'ArrowDown');
    expect(document.activeElement).to.equal(root);
    expect(currentBoundary(root).contains(counter)).to.be.true;
    const model = debug.props.cursorModel.value;
    expect(keydown(root, 'Tab').defaultPrevented).to.be.false;
    await act(() => counter.focus());
    expect(keydown(counter, 'ArrowDown').defaultPrevented).to.be.true;
    expect(counter.textContent).to.equal('41');
    expect(keydown(counter, 'ArrowUp').defaultPrevented).to.be.true;
    keydown(counter, 'ArrowUp');
    expect(counter.getAttribute('aria-valuenow')).to.equal('43');
    expect(document.activeElement).to.equal(counter);

    for (const init of [{ shiftKey: true }, { isComposing: true }]) {
      expect(keydown(counter, 'ArrowUp', init).defaultPrevented).to.be.false;
      expect(counter.getAttribute('aria-valuenow')).to.equal('43');
      expect(document.activeElement).to.equal(counter);
      expect(debug.props.cursorModel.value).to.equal(model);
    }

    expect(keydown(counter, 'Tab').defaultPrevented).to.be.false;
    expect(keydown(counter, 'Tab', { shiftKey: true }).defaultPrevented).to.be.false;

    keydown(counter, 'Escape');
    expect(document.activeElement).to.equal(root);
    expect(debug.props.cursorModel.value).to.equal(model);
    expect(counter.textContent).to.equal('43');
    keydown(root, 'Tab', { shiftKey: true });
    expect(document.activeElement).to.equal(echo);
  });

  it('reorder off → motion commands can rearrange and restore the same items', async () => {
    storage.seed(storageKey, { sample: 'recursive', reorder: true, animation: true });
    const debug = createDebugSignals();
    const p = debug.props;
    using res = await TestReact.render(<Debug debug={debug} />);
    const button = buttons(res.container);
    const move = button('Move one direct child');
    const shuffle = button('Shuffle direct children');
    const restore = button('Restore sample order');
    const commands = [move, shuffle, restore];
    const before = p.items.value!;
    const beforeIds = ids(before);

    for (const command of commands) {
      expect(pressed(command)).to.be.null;
      expect(command.getAttribute('aria-disabled')).to.equal('true');
      await click(command);
      expect(p.items.value).to.equal(before);
    }
    const view = within(res.container);
    await click(button('projection: true'));
    expect(p.animation.value).to.be.false;
    expect(view.queryByRole('button', { name: 'projection: false' })).not.to.be.null;
    await update(() => pressEnter(button('Turn reorder off')));
    expect(p.reorder.value).to.be.false;
    expect(view.queryByRole('button', { name: 'reorder: false' })).not.to.be.null;
    expect(view.queryByRole('button', { name: 'Turn reorder off' })).to.be.null;
    expect(p.animation.value).to.be.false;
    expect(p.sample.value).to.equal('recursive');
    expect(p.items.value).to.equal(before);
    for (const command of commands) {
      expect(pressed(command)).to.be.null;
      expect(command.getAttribute('aria-disabled')).not.to.equal('true');
    }

    for (const command of [move, shuffle]) {
      await click(command);
      expect(p.items.value).to.have.members(before);
      if (command === move) expect(ids(p.items.value)).not.to.eql(beforeIds);
    }
    await click(restore);
    expect(ids(p.items.value)).to.eql(beforeIds);
    expect(pressed(button('Recursive groups'))).to.equal('true');
  });
});

/** Render the specimen's adopted signals without the DevHarness redraw scheduler. */
function Sample({ debug }: React.ComponentProps<typeof Root>) {
  Signal.useRedrawEffect(debug.listen);
  return <Root debug={debug} />;
}

function buttons(container: HTMLElement) {
  const view = within(container);
  return (name: string) => view.getByRole('button', { name });
}

const pressed = (button: HTMLElement) => button.getAttribute('aria-pressed');
const click = (button: HTMLElement) => update(() => button.click());

/** Signal.useRedrawEffect schedules the specimen redraw on the next microtask. */
function update(action: () => void) {
  return act(async () => {
    action();
    await Schedule.micro();
  });
}

/** Exclude only the specimen's full item dump during synchronous dispatch. */
function reorderKeydown(root: HTMLElement, key: 'ArrowUp' | 'ArrowDown', repeat: boolean) {
  const info = console.info;
  console.info = (...args) => {
    if (args[0] !== '⚡️ KeyValue.reorder.onChange:') info(...args);
  };
  try {
    return keydown(root, key, { altKey: true, repeat });
  } finally {
    console.info = info;
  }
}

function pressEnter(button: HTMLElement) {
  button.focus();
  keydown(button, 'Enter');
  keyup(button, 'Enter');
}
