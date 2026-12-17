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
import { HarnessHost } from '../../Harness.Host/mod.ts';
import { DEFAULTS, Schedule } from '../common.ts';

describe('DevHarness renderer delivery', () => {
  DomMock.init({ beforeEach, afterEach });

  it('mount → targeted redraw delivers the registered ID and latest measured size', async () => {
    const instance = TestSample.instance();
    const controller = startController({ instance });
    using events = controller.events;
    const ctx = await events.ctx.get();
    using view = await TestReact.render(<HarnessHost instance={instance} />, { strict: false });
    const subject: t.DevRendererArgs[] = [];
    const header: t.DevRendererArgs[] = [];
    const delayed = Promise.withResolvers<t.RenderedResult>();
    const session = ctx.toObject().id;
    const size = { ...DEFAULTS.size, debug: { width: 400, height: 480 } };
    const resized = { ...size, debug: { width: 250, height: 480 } };

    await TestReact.act(async () => {
      const registered = Rx.firstValueFrom(events.props.changed$.pipe(Rx.timeout(1000)));
      ctx.subject.render((args) => {
        subject.push(args);
        return subject.length === 1 ? <span>Initial subject</span> : delayed.promise;
      });
      ctx.host.header.render((args) => {
        header.push(args);
        return <span>Header</span>;
      });
      await registered;
      controller.measure(session, size);
    });
    const props = ctx.toObject().props;
    const subjectId = props.subject.renderer!.id;
    const headerId = props.host.header.renderer!.id;
    expect(subject).to.eql([{ id: subjectId, size }]);
    expect(header).to.eql([{ id: headerId, size }]);
    expect(view.container.textContent).to.include('Initial subject');

    // A DEBUG-only measurement publishes props without invoking either renderer.
    await update(() => controller.measure(session, resized));
    expect(ctx.toObject().props.size).to.eql(resized);
    expect([subject.length, header.length]).to.eql([1, 1]);
    await update(() => ctx.redraw('harness'));
    expect([subject.length, header.length]).to.eql([1, 2]);
    expect(header[1]).to.eql({ id: headerId, size: resized });
    await update(() => ctx.redraw('subject'));
    expect(subject[1]).to.eql({ id: subjectId, size: resized });
    expect(view.container.textContent).to.include('Initial subject');

    await TestReact.act(async () => {
      delayed.resolve(<span>Delayed subject</span>);
      await delayed.promise;
    });
    expect(view.container.textContent).to.include('Delayed subject');
    expect(view.container.textContent).not.to.include('Initial subject');
    expect([subject.length, header.length]).to.eql([2, 2]);
  });
});

function update(fn: () => unknown) {
  return TestReact.act(async () => {
    await fn();
    await Schedule.frames(2);
  });
}
