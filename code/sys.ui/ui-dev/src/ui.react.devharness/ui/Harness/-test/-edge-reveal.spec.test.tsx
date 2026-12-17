import { TestReact, within } from '@sys/ui-react/testing/server';
import {
  afterEach,
  beforeEach,
  describe,
  DomMock,
  expect,
  it,
  TestSample,
} from '../../../-test.ts';
import { D as Debug } from '../../Harness.Panel.Debug/common.ts';
import spec from '../-spec/-SPEC.EdgeReveal.tsx';
import { D, DEFAULTS, DevBus, Is, Schedule } from '../common.ts';
import { Harness } from '../mod.ts';

describe('Edge Reveal SPEC', () => {
  DomMock.init({ beforeEach, afterEach });

  it('the parent traces and resizes the same child through DEBUG suppression', async () => {
    const instance = TestSample.instance();
    using parent = DevBus.events(instance);
    using view = await TestReact.render(<Harness instance={instance} spec={spec} />);
    const selector = `[data-component="${D.displayName}"]`;
    const root = view.container.querySelector(selector)!;
    const nested = () => root.querySelector<HTMLElement>(selector);
    const draft = () => nested()?.querySelector('input[aria-label="DEBUG draft"]');
    const grip = () => nested()?.querySelector<HTMLButtonElement>('button[aria-expanded]');
    const mounted = () => !Is.nil(draft()) && !Is.nil(grip());
    await until(mounted);
    const original = nested()!;
    const props = (await parent.info.get()).render.props!;
    expect(props.subject.size).to.eql({ mode: 'center', width: 949, height: 320 });
    expect(props.host.tracelineColor).to.eql(DEFAULTS.props.host.tracelineColor);

    const controls = root.querySelector('[aria-label="DEBUG width"]')!
      .closest<HTMLElement>(`[data-component="${Debug.displayName}"]`)!;
    expect(controls.closest(selector)).to.equal(root);
    const choose = (label: string, width: string) =>
      TestReact.act(async () => {
        const group = controls.querySelector<HTMLElement>(`[aria-label="${label}"]`)!;
        within(group).getByText(width).click();
        await Schedule.micro();
      });
    const win = root.ownerDocument.defaultView!;

    await choose('Harness width', '320');
    await until(() => win.getComputedStyle(original.parentElement!).width === '320px');
    // Allow the initial measurement redraw to reach the registered subject renderer.
    const settle = () => TestReact.act(() => Schedule.frames(2));
    const count = (label: string) =>
      Number(within(controls).getByText(label).nextElementSibling!.textContent);
    const subject = () => within(original).getByText('Subject clicks: 0');
    await settle();
    const button = subject();
    const renders = count('Subject renderer calls');
    const commits = count('Measurement commits');
    expect(renders).to.be.greaterThan(0);
    expect(commits).to.be.greaterThan(0);
    await TestReact.act(() => grip()!.click());
    await settle();
    expect(grip()!.getAttribute('aria-expanded')).to.eql('true');
    expect(count('Measurement commits')).to.eql(commits);
    expect(subject()).to.equal(button);
    await choose('DEBUG width', '0');
    await until(() => grip() === null && !Is.nil(draft()));
    await choose('DEBUG width', 'null');
    await until(() => draft() === null);
    await choose('DEBUG width', '400');
    await until(mounted);
    await settle();
    expect(nested()).to.equal(original);
    expect(subject()).to.equal(button);
    expect(count('Subject renderer calls')).to.eql(renders);
  });
});

/** Flush React commits between debounced SPEC writes. */
async function until(ready: () => boolean) {
  const deadline = performance.now() + 2000;
  while (!ready()) {
    if (performance.now() >= deadline) throw new Error('Edge Reveal SPEC did not settle');
    await TestReact.act(() => Schedule.tick());
  }
}
