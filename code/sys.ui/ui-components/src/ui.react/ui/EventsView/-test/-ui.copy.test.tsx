import {
  act,
  afterAll,
  beforeAll,
  describe,
  DomMock,
  expect,
  it,
  TestReact,
} from '../../../-test.ts';
import { mouse, touch } from '../../Button/-test/u.fixture.ts';
import { commandKey, keydown, keyup } from '../../KeyValue/-test/u.fixture.keyboard.ts';
import { Schedule, type t } from '../common.ts';
import { controls, recordClipboard } from './u.fixture.copy.ts';
import {
  appended,
  changingItems,
  cursorRoot,
  history,
  newer,
  number,
  older,
  openDisclosure,
  update,
} from './u.fixture.ts';

const all = 'Copy all events';
const occurrence = (ordinal: number) => `Copy event #${number.format(ordinal)}`;
const shortcut = (el: HTMLElement) => keydown(el, 'c', commandKey()).defaultPrevented;

describe('EventsView Copy', () => {
  DomMock.init({ beforeAll, afterAll });
  // Load after the mock document exists so the generated stylesheet belongs to it.
  let EventsView: t.EventsView.Lib;
  beforeAll(async () => {
    EventsView = (await import('@sys/ui-components/react/event')).EventsView;
  });

  it('50 supplied, five visible → copy literal kinds in supplied order or one occurrence', async () => {
    using clipboard = recordClipboard();
    const kinds = Array.from({ length: 50 }, (_, i) => i % 2 ? older.kind : `view:${i + 1}`);
    const text = kinds.join('\n');
    let readHidden = false;
    const items = kinds.map((kind, i) => ({
      ...older,
      get kind() {
        if (i < 45) readHidden = true;
        return kind;
      },
    }));
    const renderItem = (event: typeof older) => <em>{event.message}</em>;
    using res = await TestReact.render(<EventsView.UI {...{ items, renderItem }} tail={5} copy />);
    const { click, names } = controls(res.container);
    expect(readHidden).to.be.false;
    await click(all);
    readHidden = false;
    await click(number.format(50));
    expect(names()).to.eql([all, ...[50, 49, 48, 47, 46].map(occurrence)]);
    await click(occurrence(49));
    expect(readHidden).to.be.false;
    await click(all);
    using plain = await TestReact.render(<EventsView.UI items={items} tail={0} copy />);
    await controls(plain.container).click(all);
    expect(clipboard.writes).to.eql([text, 'view:49', text, text]);
  });

  it('one supplied event → snapshot membership but preserve the host object in both scopes', async () => {
    using clipboard = recordClipboard();
    const single = [older];
    const requests: t.EventsView.CopyRequest<typeof older>[] = [];
    using host = await TestReact.render(
      <EventsView.UI
        items={single}
        disclosure={openDisclosure}
        copy={(request) => {
          requests.push(request);
          return Promise.resolve();
        }}
      />,
    );
    const { click } = controls(host.container);
    await click(all);
    await click(occurrence(1));
    single.push(appended);
    expect(requests).to.eql([{ scope: 'all', items: [older] }, { scope: 'event', event: older }]);
    expect(requests[0]).to.have.nested.property('items[0]', older);
    expect(requests[1]).to.have.property('event', older);
    expect(clipboard.writes).to.be.empty;
  });

  it('pointer and shortcut → join the same attempt, allow another row, reject and retry', async () => {
    using clipboard = recordClipboard();
    const first = Promise.withResolvers<void>();
    const calls: string[] = [];
    using res = await TestReact.render(
      <EventsView.UI
        items={[older, newer]}
        disclosure={openDisclosure}
        copy={(request) => {
          calls.push(request.scope === 'event' ? request.event.key : 'all');
          return calls.length === 1 ? first.promise : Promise.resolve();
        }}
      />,
    );
    const { button, click, status } = controls(res.container);
    const table = history(res.container).root;
    const pressNewest = () => update(() => DomMock.Mouse.activate(button(occurrence(2))));
    act(() => table.focus());
    keydown(table, 'Enter');
    shortcut(table);
    expect(calls).to.eql(['newer']);
    await pressNewest();
    await click(occurrence(1));
    expect(calls).to.eql(['newer', 'older']);
    expect(status(occurrence(2))).to.eql('');
    expect(status(occurrence(1))).to.eql('Copied');
    await act(() => first.reject(new Error('Refused')));
    expect(status(occurrence(2))).to.eql('Copy failed');
    expect(status(occurrence(1))).to.eql('Copied');
    await pressNewest();
    expect(calls).to.eql(['newer', 'older', 'newer']);
    expect(status(occurrence(2))).to.eql('Copied');
    expect(clipboard.writes).to.be.empty;
  });

  const presses = [
    {
      input: 'mouse',
      down: (el: HTMLElement) => mouse(el, 'mousedown'),
      up: (el: HTMLElement) => mouse(el, 'mouseup'),
    },
    {
      input: 'touch',
      down: (el: HTMLElement) => touch(el, 'touchstart'),
      up: (el: HTMLElement) => touch(el, 'touchend'),
    },
    {
      input: 'Space',
      down: (el: HTMLElement) => keydown(el, ' '),
      up: (el: HTMLElement) => keyup(el, ' '),
    },
  ];
  for (const { input, down, up } of presses) {
    it(`Copy all → replacing a snapshot retires a held ${input} press, not the count`, async () => {
      const writes: string[] = [];
      const { Host, replace } = changingItems(EventsView.UI, {
        items: [older],
        copy(request) {
          if (request.scope === 'all') writes.push(request.items[0].key);
          return Promise.resolve();
        },
      });
      using res = await TestReact.render(<Host />);
      const { button } = controls(res.container);
      const original = button(all);
      const count = button(number.format(1));
      const summary = count.closest<HTMLElement>(cursorRoot)!;
      act(() => original.focus());
      down(original);
      await replace([newer]);
      const replacement = button(all);
      up(replacement);
      expect(writes).to.be.empty;
      expect(replacement).not.to.equal(original);
      expect(document.activeElement).to.equal(summary);
      act(() => replacement.focus());
      down(replacement);
      up(replacement);
      await act(() => Schedule.micro());
      expect(writes).to.eql(['newer']);
      act(() => count.focus());
      await replace([newer, appended]);
      expect(button(number.format(2))).to.equal(count);
      expect(document.activeElement).to.equal(count);
    });
  }

  it('Copy all retires → keep focus moved by the host during replacement', async () => {
    const { Host, replace } = changingItems(EventsView.UI, {
      items: [older],
      copy: () => Promise.resolve(),
      renderItem: (event) => (
        <button
          type='button'
          ref={(el) => {
            if (event === newer) el?.focus();
          }}
        >
          Inspect
        </button>
      ),
    });
    using res = await TestReact.render(<Host />);
    const { button } = controls(res.container);
    act(() => button(all).focus());
    await replace([newer]);
    expect(document.activeElement).to.equal(button('Inspect'));
  });

  it('replace a keyless occurrence mid-press → retire the gesture and return focus to history', async () => {
    const calls: string[] = [];
    const { Host, replace } = changingItems(EventsView.UI, {
      items: [older],
      disclosure: openDisclosure,
      copy(request) {
        if (request.scope === 'event') calls.push(request.event.key);
        return Promise.resolve();
      },
    });
    using res = await TestReact.render(<Host />);
    const { button } = controls(res.container);
    const table = history(res.container).root;
    const original = button(occurrence(1));
    act(() => original.focus());
    await update(() => DomMock.Mouse.down(original));
    await replace([newer]);
    const replacement = button(occurrence(1));
    await update(() => DomMock.Mouse.up(replacement));
    expect(calls).to.be.empty;
    expect(replacement).not.to.equal(original);
    expect(document.activeElement).to.equal(table);
    await update(() => DomMock.Mouse.activate(replacement));
    expect(calls).to.eql(['newer']);
  });

  it('replace a keyless snapshot → old writes cannot block or confirm new ones', async () => {
    const original = { all: Promise.withResolvers<void>(), event: Promise.withResolvers<void>() };
    const next = { all: Promise.withResolvers<void>(), event: Promise.withResolvers<void>() };
    const calls: string[] = [];
    const { Host, replace } = changingItems(EventsView.UI, {
      items: [older],
      disclosure: openDisclosure,
      copy(request) {
        const event = request.scope === 'event' ? request.event : request.items[0];
        calls.push(`${request.scope}:${event.key}`);
        const writes = event === older ? original : next;
        return writes[request.scope].promise;
      },
    });
    using res = await TestReact.render(<Host />);
    const { click, status } = controls(res.container);
    const table = history(res.container).root;
    act(() => table.focus());
    await click(all);
    await click(occurrence(1));
    await replace([newer]);
    expect(document.activeElement).to.equal(table);
    await click(all);
    await click(occurrence(1));
    expect(calls).to.eql(['all:older', 'event:older', 'all:newer', 'event:newer']);
    await act(() => original.event.resolve());
    expect(status(all)).to.eql('');
    expect(status(occurrence(1))).to.eql('');
    await act(() => original.all.resolve());
    expect(status(all)).to.eql('');
    await act(() => next.all.reject(new Error('Refused')));
    expect(status(all)).to.eql('Copy failed');
    expect(status(occurrence(1))).to.eql('');
    await act(() => next.event.resolve());
    expect(status(all)).to.eql('Copy failed');
    expect(status(occurrence(1))).to.eql('Copied');
  });

  it('move a unique key → keep its attempt until it leaves the visible tail', async () => {
    const moved = Promise.withResolvers<void>();
    const evicted = Promise.withResolvers<void>();
    const calls: string[] = [];
    const { Host, replace } = changingItems(EventsView.UI, {
      items: [older, newer],
      tail: 2,
      getOccurrenceKey: (event) => event.key,
      copy(request) {
        if (request.scope === 'all') return Promise.resolve();
        calls.push(request.event.key);
        return calls.length === 1 ? moved.promise : evicted.promise;
      },
    });
    using res = await TestReact.render(<Host />);
    const { button, click, status } = controls(res.container);
    await click(number.format(2));
    await click(all);
    expect(status(all)).to.eql('Copied');
    const control = button(occurrence(2));
    act(() => control.focus());
    await update(() => DomMock.Mouse.down(control));
    // The host can recreate an event object without changing its occurrence key.
    await replace([{ ...newer }, appended]);
    expect(status(all)).to.eql('');
    expect(button(occurrence(1))).to.equal(control);
    expect(document.activeElement).to.equal(control);
    await update(() => DomMock.Mouse.up(control));
    expect(calls).to.eql(['newer']);
    await replace([appended, { ...newer }]);
    await click(occurrence(2));
    expect(calls).to.eql(['newer']);
    await act(() => moved.resolve());
    expect(status(occurrence(2))).to.eql('Copied');
    expect(status(occurrence(1))).to.eql('');

    await click(occurrence(2));
    await replace([newer, appended, older]);
    expect(document.activeElement).to.equal(history(res.container).root);
    await replace([newer, appended]);
    await act(() => evicted.resolve());
    expect(calls).to.eql(['newer', 'newer']);
    expect(status(occurrence(1))).to.eql('');
    await click(occurrence(1));
    expect(calls).to.eql(['newer', 'newer', 'newer']);
    expect(status(occurrence(1))).to.eql('Copied');
    await click(all);
    await click(number.format(2));
    await click(number.format(2));
    expect(status(all)).to.eql('Copied');
    expect(status(occurrence(1))).to.eql('');
  });

  it('duplicate and blank keys → retire ambiguous actions but keep all occurrences in Copy all', async () => {
    const items = [older, newer, { ...older, key: ' ' }, { ...newer }];
    const requests: t.EventsView.CopyRequest<typeof older>[] = [];
    const { Host, replace } = changingItems(EventsView.UI, {
      items: [older, newer],
      disclosure: openDisclosure,
      getOccurrenceKey: (event) => event.key,
      copy(request) {
        requests.push(request);
        return Promise.resolve();
      },
    });
    using res = await TestReact.render(<Host />);
    const { names, click, status } = controls(res.container);
    await click(occurrence(2));
    expect(status(occurrence(2))).to.eql('Copied');
    await replace(items);
    expect(names()).to.eql([all, occurrence(1)]);
    const table = history(res.container).root;
    act(() => table.focus());
    keydown(table, 'Enter');
    shortcut(table);
    await click(all);
    expect(requests).to.eql([
      { scope: 'event', event: newer },
      { scope: 'event', event: older },
      { scope: 'all', items },
    ]);
    await replace([older, newer]);
    expect(status(occurrence(2))).to.eql('');
  });

  it('summary entry and count Escape → Copy stays local and history Left returns to count', async () => {
    const items = [older, newer, appended];
    const projected: string[] = [];
    const calls: string[] = [];
    using res = await TestReact.render(
      <EventsView.UI
        items={items}
        tail={1}
        style={{ width: 280 }}
        renderItem={(event) => {
          projected.push(event.key);
          return event.kind;
        }}
        copy={(request) => {
          calls.push(request.scope === 'event' ? request.event.key : 'all');
          return Promise.resolve();
        }}
      />,
    );
    const { button, click } = controls(res.container);
    const count = button(number.format(3));
    const summary = count.closest<HTMLElement>(cursorRoot)!;
    // The host leaves room outside the viewer. Actual row bounds require a browser.
    const viewer = summary.parentElement!;
    const style = viewer.ownerDocument.defaultView!.getComputedStyle(viewer);
    expect(style.width).to.eql('280px');
    expect(style.paddingInlineEnd).to.be.oneOf(['', '0px']);
    act(() => summary.focus());
    expect(shortcut(summary)).to.be.false;
    keydown(summary, 'ArrowDown');
    expect(shortcut(summary)).to.be.true;
    await act(() => Schedule.micro());
    keydown(summary, 'Escape');
    act(() => count.focus());
    expect(shortcut(count)).to.be.false;
    keydown(count, 'Escape');
    expect(document.activeElement).to.equal(summary);
    expect(shortcut(summary)).to.be.true;
    await click(number.format(3));
    const table = history(res.container).root;
    expect([...new Set(projected)]).to.eql(['appended']);
    projected.length = 0;
    act(() => table.focus());
    expect(shortcut(table)).to.be.false;
    keydown(table, 'Enter');
    expect(shortcut(table)).to.be.true;
    await act(() => Schedule.micro());
    expect(projected).to.be.empty;
    expect(calls).to.eql(['all', 'all', 'appended']);
    keydown(table, 'ArrowLeft');
    expect(document.activeElement).to.equal(count);
  });

  it('off, empty or embedded → no Copy controls or extra cursor roots', async () => {
    const items = [older, newer];
    using off = await TestReact.render(
      <>
        <EventsView.UI items={items} copy={false} />
        <EventsView.UI items={[]} copy />
        <EventsView.Value items={items} disclosure={openDisclosure} />
      </>,
    );
    expect(off.container.querySelector(cursorRoot)).to.eql(null);
    expect(controls(off.container).names()).to.be.empty;
  });
});
