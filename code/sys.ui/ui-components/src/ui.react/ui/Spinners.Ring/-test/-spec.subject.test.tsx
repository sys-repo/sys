import { renderToStaticMarkup } from 'react-dom/server';
import { ns, SpecsComponents } from '../../../../-test/-specs.ts';
import {
  act,
  afterAll,
  describe,
  DomMock,
  expect,
  hostFixture,
  it,
  storageFixture,
  TestReact,
  within,
} from '../../../-test.ts';
import { STORAGE_KEY } from '../common.ts';
import type { DebugSignals } from '../-spec/-SPEC.Debug.tsx';

describe('Spinners.Ring specimen', () => {
  afterAll(DomMock.unpolyfill);

  it('opens on one ring, opts into comparison, and resets to the original subject', async () => {
    using _storage = storageFixture();
    const { default: suite } = await SpecsComponents[`${ns}: Spinners.Ring`]();
    using host = await hostFixture(suite);
    await host.run();
    const debug = await host.debug<DebugSignals>();
    const render = async () => renderToStaticMarkup(await host.subject());
    const initial = await render();
    expect(initial.match(/<svg\b/g)).to.have.length(1);
    const { Debug } = await import('../-spec/-SPEC.Debug.tsx');
    using panel = await TestReact.render(<Debug debug={debug} />);
    const controls = within(panel.container);
    const click = (name: string) => act(async () => controls.getByRole('button', { name }).click());

    await click('arc: (undefined)');
    expect(await render()).not.to.include('data-part="arc"');
    await click('arc: false');
    expect(await render()).to.include('data-part="arc"');
    await click('arc: true');
    expect(await render()).to.eql(initial);

    await click('diameter: 22');
    expect(await render()).to.include('width="40"');
    await click('thickness: (undefined)');
    expect(await render()).to.include('stroke-width="1"');
    await click('Custom paint');
    await click('diameter: 40');
    expect(await render()).to.include('width="82"').and.to.include('stroke-width="1"');

    await click('Comparison');
    expect(controls.queryByRole('button', { name: /^diameter:/ })).to.eql(null);
    expect(controls.queryByRole('button', { name: /^thickness:/ })).to.eql(null);
    expect((await render()).match(/<svg\b/g)?.length).to.be.greaterThan(1);
    await click('(reset)');
    expect(await render()).to.eql(initial);
  });

  for (const reopening of ['new host', 'same host'] as const) {
    it(`${reopening}: reopening Comparison restores one default ring and retains theme`, async () => {
      using storage = storageFixture();
      storage.seed(STORAGE_KEY.DEV, { theme: 'Dark' });
      const { default: suite } = await SpecsComponents[`${ns}: Spinners.Ring`]();
      using host = await hostFixture(suite);
      await host.run();
      const { Debug } = await import('../-spec/-SPEC.Debug.tsx');
      {
        using panel = await TestReact.render(<Debug debug={await host.debug<DebugSignals>()} />);
        const controls = within(panel.container);
        const steps = [
          'theme: Dark',
          'diameter: 22',
          'thickness: (undefined)',
          'arc: (undefined)',
          'Comparison',
        ];
        for (const name of steps) {
          await act(async () => controls.getByRole('button', { name }).click());
        }
        const comparison = renderToStaticMarkup(await host.subject());
        expect(comparison.match(/<svg\b/g)?.length).to.be.greaterThan(1);
      }
      if (reopening === 'new host') host[Symbol.dispose]();
      using next = reopening === 'new host' ? await hostFixture(suite) : undefined;
      const reopened = next ?? host;
      if (!next) await host.controller.load.fire(suite);
      await reopened.run();
      const subject = renderToStaticMarkup(await reopened.subject());
      expect(subject.match(/<svg\b/g)).to.have.length(1);
      expect(subject).to.include('width="22"').and.to.include('data-part="arc"');
      using panel = await TestReact.render(<Debug debug={await reopened.debug<DebugSignals>()} />);
      const controls = within(panel.container);
      for (const name of ['theme: Light', 'arc: (undefined)', 'thickness: (undefined)']) {
        controls.getByRole('button', { name });
      }
    });
  }
});
