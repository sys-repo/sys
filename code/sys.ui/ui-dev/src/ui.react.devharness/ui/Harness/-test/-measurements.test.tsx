import { TestReact } from '@sys/ui-react/testing/server';
import {
  afterEach,
  beforeEach,
  describe,
  DomMock,
  expect,
  it,
  Rx,
  type t,
  TestSample,
} from '../../../-test.ts';
import { startController } from '../../../u/m.Bus/Bus.Controller.ts';
import { RxBus } from '../../../u/m.RxBus/mod.ts';
import { DEFAULTS, DevBus, Schedule } from '../common.ts';
import { useMeasurements } from '../use.Measurements.ts';

describe('DevHarness measured boxes', () => {
  DomMock.init({ beforeEach, afterEach });

  it('a resize between a DEBUG edit and its flush preserves both commits', async () => {
    const controller = startController({ instance: TestSample.instance() });
    using events = controller.events;
    const ctx = await events.ctx.get();
    await events.props.change.fire((draft) => void (draft.debug.width = 400));
    const { session } = (await events.info.get()).instance;
    const flushed = () => Rx.firstValueFrom(events.props.changed$.pipe(Rx.timeout(1000)));

    // Exercise both a fresh props tree after a state commit and consecutive edits.
    await events.state.change.fire({}, {});
    await resizeDuringEdit(400, 250, 949);
    await resizeDuringEdit(250, 400, 320);

    async function resizeDuringEdit(before: number, after: number, width: number) {
      const size = { ...DEFAULTS.size, harness: { width, height: 320 } };
      ctx.debug.width(after);
      const measured = flushed();
      controller.measure(session, size);
      expect((await measured).info.render.props?.debug.width).to.eql(before);
      expect(ctx.toObject().props.size).to.eql(size);
      expect(ctx.toObject().props.debug.width).to.eql(after);
      const committed = (await flushed()).info.render.props!;
      expect(committed.debug.width).to.eql(after);
      expect(committed.size).to.eql(size);
    }
  });

  it('an asynchronous bus connection delivers completed measurements in order', async () => {
    const instance = TestSample.instance();
    const controller = startController({ instance });
    using events = controller.events;
    await events.ctx.get();
    await events.props.change.fire((draft) => void (draft.debug.width = 400));
    const { session } = (await events.info.get()).instance;
    const bus = RxBus();
    using _connection = RxBus.connect([instance.bus, bus]);
    using peer = DevBus.events({ id: instance.id, bus });
    const widths: number[] = [];
    peer.props.changed$.subscribe(({ info }) => widths.push(info.render.props!.size.harness.width));
    const delivered = Rx.firstValueFrom(peer.state.changed$.pipe(Rx.timeout(1000)));
    for (const width of [949, 320]) {
      controller.measure(session, { ...DEFAULTS.size, harness: { width, height: 320 } });
    }
    await events.state.change.fire({}, {});
    await delivered;
    expect(widths).to.eql([949, 320]);
  });

  it('a reset by an earlier observer retires the measurement before context delivery', async () => {
    const controller = startController({ instance: TestSample.instance() });
    using events = controller.events;
    let reset: Promise<t.DevResetRes>;
    events.props.changed$.pipe(
      Rx.filter((e) => e.info.render.props?.size.harness.width === 949),
      Rx.take(1),
    ).subscribe(() => reset = events.reset.fire());
    const ctx = await events.ctx.get();
    await events.props.change.fire((draft) => void (draft.debug.width = 250));
    const { session } = (await events.info.get()).instance;
    const deliveries: string[] = [];
    events.info.changed$.subscribe(({ message }) => deliveries.push(message));
    controller.measure(session, { ...DEFAULTS.size, harness: { width: 949, height: 320 } });
    await reset!;
    expect(deliveries).to.eql(['reset']);
    expect(ctx.toObject().props).to.eql(DEFAULTS.props);
  });

  for (const kind of ['state', 'props'] as const) {
    it(`measurement → pending ${kind} write → reset retires both writers before redraw`, async () => {
      const controller = startController({ instance: TestSample.instance() });
      using events = controller.events;
      await events.ctx.get();
      const init = () => events.props.change.fire((draft) => void (draft.debug.width = 400));
      await init();
      const { session } = (await events.info.get()).instance;
      const size = { ...DEFAULTS.size, harness: { width: 949, height: 320 } };
      const redraws: t.DevRedraw['target'][] = [];
      const commits: string[] = [];
      events.redraw.$.subscribe(({ target }) => redraws.push(target));
      events.info.changed$.subscribe(({ message }) => commits.push(message));

      const gate = Promise.withResolvers<void>();
      let write: Promise<t.DevStateChangeRes>;
      let reset: Promise<t.DevResetRes>;
      events.props.changed$.pipe(Rx.take(1)).subscribe(() => {
        write = kind === 'state'
          ? events.state.change.fire({}, () => gate.promise)
          : events.props.change.fire(() => gate.promise);
        reset = events.reset.fire();
      });
      controller.measure(session, size);
      const replacement = (await reset!).info!.instance.session;
      expect(replacement).not.to.equal(session);
      // Props acknowledges the request immediately; state responds after the mutator returns.
      if (kind === 'props') expect((await write!).info?.instance.session).to.equal(session);
      gate.resolve();
      if (kind === 'state') expect((await write!).info?.instance.session).to.equal(replacement);
      await Schedule.frames(2);
      expect(commits).to.eql(['props:write', 'reset']);
      const next = await events.info.get();
      expect(next.instance.session).to.equal(replacement);
      expect(next.render.props).to.eql(undefined);
      expect(redraws).to.eql([]);

      await init();
      controller.measure(session, size);
      expect((await events.info.get()).render.props?.size).to.eql(DEFAULTS.size);
      controller.measure(replacement, size);
      await Schedule.frames(2);
      expect((await events.info.get()).render.props?.size).to.eql(size);
      expect(redraws).to.eql(['subject']);
    });
  }

  it('follows replacements, coalesces resize batches and redraws only for subject-affecting sizes', async () => {
    const controller = startController({ instance: TestSample.instance() });
    using events = controller.events;
    await events.ctx.get();
    await events.props.change.fire((draft) => void (draft.debug.width = 400));
    const initial = await events.info.get();
    const sizes: t.DevRenderedSize[] = [];
    let redraws = 0;
    events.props.changed$.subscribe(({ message, info }) => {
      const size = info.render.props?.size;
      if (message === 'props:write' && size) sizes.push(size);
    });
    events.redraw.$.subscribe(({ target }) => {
      if (target === 'subject') redraws++;
    });

    const win = document.defaultView!;
    const original = Object.getOwnPropertyDescriptor(win, 'ResizeObserver');
    const deliveries = new Map<Element, () => void>();
    class Observer {
      constructor(readonly notify: () => void) {}
      observe(node: Element) {
        deliveries.set(node, this.notify);
      }
      disconnect() {
        deliveries.clear();
      }
    }
    Object.defineProperty(win, 'ResizeObserver', { configurable: true, value: Observer });

    const fixture = TestReact.renderHook(() =>
      useMeasurements(controller.measure, initial.instance.session)
    );
    try {
      const makeBox = (width: number, height = 300) => {
        const element = document.createElement('div');
        const box = { width, height };
        element.getBoundingClientRect = () => new win.DOMRect(0, 0, box.width, box.height);
        return { element, box, notify: () => deliveries.get(element)!() };
      };
      const root = makeBox(949);
      const host = makeBox(949);
      const subject = makeBox(600);
      const debug = makeBox(400);
      const change = async (fn: () => void) => {
        await TestReact.act(async () => {
          fn();
          await Schedule.micro();
        });
        const committed = (await events.info.get()).render.props?.size;
        await Schedule.frames(2);
        return committed;
      };

      const mounted = await change(() => {
        const { rootRef, hostRef, subjectRef, debugRef } = fixture.result.current;
        rootRef(root.element);
        hostRef(host.element);
        subjectRef(subject.element);
        debugRef(debug.element);
      });
      expect(fixture.result.current.narrow).to.eql(true);
      expect(mounted?.debug).to.eql(debug.box);
      sizes.length = 0;
      redraws = 0;

      // The delayed write itself must retain the measured size, without a repair write.
      const pending = Promise.withResolvers<void>();
      const write = events.state.change.fire({}, () => pending.promise);
      await change(() => {
        debug.box.width = 250;
        debug.notify();
      });
      pending.resolve();
      const result = await write;
      await Schedule.frames(2);
      expect(result.info?.render.props?.size.debug).to.eql(debug.box);
      expect(sizes.map((e) => e.debug.width)).to.eql([250]);

      const hidden = await change(() => {
        debug.box.width = debug.box.height = 0;
        debug.notify();
      });
      expect(hidden?.debug).to.eql({ width: 0, height: 0 });
      const { debugRef } = fixture.result.current;
      const removed = await change(() => debugRef(null));
      expect(removed?.debug).to.eql({ width: -1, height: -1 });

      const restored = makeBox(400);
      const enabled = await change(() => debugRef(restored.element));
      expect(enabled?.debug).to.eql(restored.box);
      const retired = deliveries.get(restored.element)!;
      const replacement = makeBox(400);
      const before = sizes.length;
      await change(() => debugRef(replacement.element));
      restored.box.width = 100;
      await change(retired);
      expect(sizes.length).to.eql(before);
      expect(redraws).to.eql(0);

      await change(() => {
        replacement.box.width = 350;
        subject.box.width = 580;
        replacement.notify();
        subject.notify();
      });
      expect(sizes.slice(before)).to.eql([{
        harness: root.box,
        host: host.box,
        subject: subject.box,
        debug: replacement.box,
      }]);
      expect(redraws).to.eql(1);

      const docked = await change(() => {
        root.box.width = 950;
        host.box.width = 600;
        root.notify();
      });
      expect(fixture.result.current.narrow).to.eql(false);
      expect(docked?.host).to.eql(host.box);
      expect(redraws).to.eql(2);

      // Retire a queued measurement before its microtask reads the old nodes.
      const count = sizes.length;
      await TestReact.act(async () => {
        host.box.width = 500;
        host.notify();
        await events.reset.fire();
      });
      await change(host.notify);
      expect(sizes.length).to.eql(count);
      expect(redraws).to.eql(2);
    } finally {
      fixture.unmount();
      if (original) Object.defineProperty(win, 'ResizeObserver', original);
      else Reflect.deleteProperty(win, 'ResizeObserver');
    }
  });
});
