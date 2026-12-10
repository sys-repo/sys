import {
  act,
  afterAll,
  beforeAll,
  describe,
  DomMock,
  expect,
  hostFixture,
  it,
  storageFixture,
  TestReact,
  within,
} from '../../../-test.ts';
import { D, type t } from '../common.ts';
import { SAMPLE } from '../-spec/-samples.tsx';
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
    expect(pressed(simple)).to.equal('false');
    await click(simple);
    expect(pressed(simple)).to.equal('true');
    expect(pressed(comprehensive)).to.equal('false');
    expect(storage.read(storageKey)).to.have.property('sample', 'simple');
    expect(createDebugSignals().props.sample.value).to.equal('simple');
    expect(ids(p.items.value)).to.eql(simpleIds);

    await act(() => {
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
      expect(pressed(command)).to.equal(null);
      expect(command.getAttribute('aria-disabled')).to.equal('true');
      await click(command);
      expect(p.items.value).to.equal(before);
    }
    await click(button('animation: true'));
    expect(p.animation.value).to.equal(false);
    const reorder = button('reorder: true');
    await act(() => pressEnter(button('Turn reorder off')));
    expect(reorder.textContent).to.equal('reorder: false');
    expect(res.container.textContent).not.to.include('Turn reorder off');
    expect(p.animation.value).to.equal(false);
    expect(p.sample.value).to.equal('recursive');
    expect(p.items.value).to.equal(before);
    expect(ids(p.items.value)).to.eql(beforeIds);
    for (const command of commands) {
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

function buttons(container: HTMLElement) {
  const view = within(container);
  return (name: string) => view.getByRole('button', { name });
}

const pressed = (button: HTMLElement) => button.getAttribute('aria-pressed');
const click = (button: HTMLElement) => act(() => button.click());

function pressEnter(button: HTMLElement) {
  button.focus();
  keydown(button, 'Enter');
  keyup(button, 'Enter');
}
