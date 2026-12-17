import { TestReact, within } from '@sys/ui-react/testing/server';
import {
  afterEach,
  beforeEach,
  describe,
  DomMock,
  expect,
  it,
  Rx,
  SAMPLES,
  type t,
  TestSample,
} from '../../../-test.ts';
import { createSpec } from '../../../-test/sample.specs/-SPEC.MySample.tsx';
import { DevBus, Json, Schedule } from '../common.ts';
import { Harness } from '../mod.ts';

describe('MySample SPEC', () => {
  DomMock.init({ beforeEach, afterEach });

  it('subset → rerun → reset → replacement keeps state local to each host and session', async () => {
    const demo = createSpec({ rowDelay: 0 });
    await demo.init();
    const init = demo.state.tests.find((test) => test.description === 'init')!.id;
    using a = DevBus.events(TestSample.instance());
    using b = DevBus.events(TestSample.instance());
    const ready = [a, b].map(({ run }) => Rx.firstValueFrom(run.res$.pipe(Rx.timeout(1000))));
    using left = await TestReact.render(<Harness instance={a.instance} />, { strict: false });
    using right = await TestReact.render(<Harness instance={b.instance} />, { strict: false });
    await change(() => Promise.all(ready));
    const hostA = left.container;
    const hostB = right.container;
    const increment = 'increment (+)';

    await load(a, demo);
    await run(a, init);
    expect(count(hostA)).to.eql(0);
    expect(within(hostA).queryByText(increment)).to.equal(null);
    await run(a);
    await load(b, demo);
    await run(b);
    await change(() => within(hostA).getByText('🐷 MySample').click());
    expect([count(hostA), count(hostB)]).to.eql([1, 0]);
    await click(hostA, increment);
    await click(hostB, 'decrement (-)');
    expect([count(hostA), count(hostB)]).to.eql([2, -1]);

    await run(a);
    expect(count(hostA)).to.eql(2);
    await run(a, init);
    expect(count(hostA)).to.eql(2);
    expect(within(hostA).queryAllByText(increment)).to.have.length(1);

    await change(async () => expect((await a.reset.fire()).error).to.eql(undefined));
    await checkFreshSession();
    await load(a, SAMPLES.Sample1);
    await run(a);
    expect(hostA.textContent).to.include('Hello <Subject>');
    await load(a, demo);
    await checkFreshSession();

    await click(hostA, 'throw error');
    expect(hostA.textContent).to.include('MySample: 🐷 Intentional error');
    expect(count(hostB)).to.eql(-1);

    async function checkFreshSession() {
      await run(a);
      expect(count(hostA)).to.eql(0);
      await click(hostA, increment);
      expect(count(hostA)).to.eql(1);
    }
  });
});

function count(host: HTMLElement) {
  return Json.parse<{ count: number }>(host.querySelector('pre')!.textContent)?.count;
}

function load(events: t.DevEvents, spec: t.TestSuiteModel | t.SpecImport) {
  return change(async () => expect((await events.load.fire(spec)).error).to.eql(undefined));
}

function run(events: t.DevEvents, only?: string) {
  return change(async () => {
    const res = await events.run.fire({ only });
    expect(res.error).to.eql(undefined);
    expect(res.info?.run.results?.ok).to.eql(true);
  });
}

async function click(host: HTMLElement, label: string) {
  const grip = host.querySelector<HTMLButtonElement>('button[aria-label="DEBUG panel"]');
  if (grip?.getAttribute('aria-expanded') === 'false') await change(() => grip.click());
  const control = within(host).getByText(label);
  expect(control.closest('[inert]')).to.equal(null);
  await change(() => control.click());
}

function change(fn: () => unknown) {
  return TestReact.act(async () => {
    await fn();
    await Schedule.frames(2);
  });
}
