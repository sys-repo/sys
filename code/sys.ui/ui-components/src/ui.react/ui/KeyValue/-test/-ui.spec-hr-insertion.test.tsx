import {
  act,
  afterEach,
  beforeEach,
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
import { DataAttr } from '../common.ts';
import { currentBoundary, focusRoot } from './u.fixture.cursor.ts';

describe('KeyValue spec UI: HR insertion', () => {
  DomMock.init({ beforeEach, afterEach });

  it('inserts one hr through the host-owned Option+Enter insertion path', async () => {
    using ctx = await renderRoot({
      items: [
        { id: 'alpha', k: 'alpha' },
        { id: 'bravo', k: 'bravo' },
      ],
      current: 'alpha',
    });

    ctx.focus();
    const first = await pressOptionEnter();
    const second = await pressOptionEnter();

    expect(first.defaultPrevented).to.eql(true);
    expect(second.defaultPrevented).to.eql(false);
    expect(ctx.ids()).to.eql(['alpha', 'inserted:hr:1', 'bravo']);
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

    ctx.focus();
    const event = await pressOptionEnter();

    expect(event.defaultPrevented).to.eql(false);
    expect(ctx.ids()).to.eql(['alpha', 'cut', 'bravo']);
  });
});

async function renderRoot(args: {
  readonly items: t.KeyValue.Item[];
  readonly current: string;
}) {
  const debug = createDebugSignals();
  const p = debug.props;
  p.cursor.value = true;
  p.items.value = args.items;
  p.cursorModel.value = { current: { path: [args.current] } };

  const res = await TestReact.render(<Root debug={debug} />, { strict: false });
  await Schedule.micro();
  return {
    focus() {
      const root = focusRoot(res.container);
      expect(currentBoundary(root).getAttribute(DataAttr.cursorPath)).to.eql(
        `/${args.current}`,
      );
    },
    ids: () => p.items.value?.map((item) => item.id),
    [Symbol.dispose]: () => res.dispose(),
  };
}

async function pressOptionEnter() {
  const event = DomMock.Keyboard.keydownEvent('Enter', {
    altKey: true,
    cancelable: true,
  });
  act(() => DomMock.Keyboard.fire(event));

  const enter = DomMock.Keyboard.keyupEvent('Enter', {
    altKey: true,
    bubbles: true,
    cancelable: true,
  });
  const alt = DomMock.Keyboard.keyupEvent('Alt', { bubbles: true, cancelable: true });
  act(() => {
    DomMock.Keyboard.fire(enter);
    DomMock.Keyboard.fire(alt);
  });
  await Schedule.micro();
  return event;
}
