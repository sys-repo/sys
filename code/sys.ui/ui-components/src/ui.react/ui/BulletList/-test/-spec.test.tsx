import React from 'react';
import {
  act,
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  DomMock,
  expect,
  hostFixture,
  it,
  storageFixture,
  TestReact,
  within,
} from '../../../-test.ts';
import { Signal } from '../common.ts';

describe('BulletList specimen', () => {
  let storage: ReturnType<typeof storageFixture>;
  let host: Awaited<ReturnType<typeof hostFixture>>;
  beforeAll(() => void (storage = storageFixture()));
  beforeEach(async () => void (host = await hostFixture()));
  afterEach(() => host[Symbol.dispose]());
  afterAll(async () => {
    storage[Symbol.dispose]();
    await DomMock.unpolyfill();
  });

  async function setup() {
    const { createDebugSignals, Debug } = await import('../-spec/-SPEC.Debug.tsx');
    const debug = await createDebugSignals();
    debug.reset();
    debug.attach(host.ctx, {});
    return { createDebugSignals, debug, Debug };
  }

  it('choose a sample → only the sample changes; reopen restores it and reset restores defaults', async () => {
    const { createDebugSignals, debug, Debug } = await setup();
    const p = debug.props;
    const defaults = Signal.toObject(p);
    p.columns.value = 3;
    p.selected.value = ['localhost', 'production'];
    const baseline = Signal.toObject(p);
    using res = await TestReact.render(<Debug debug={debug} />);
    const panel = within(res.container);
    const choices = within(panel.getByRole('list'));
    const pressed = () => choices.getByRole('button', { pressed: true }).textContent;
    const samples = [
      ['(empty)', 'empty'],
      ['Example list', 'standard'],
      ['Markdown labels', 'markdown'],
      ['Layout stress', 'stress'],
      ['Focus scrolling', 'scroll'],
      ['Numbered items', 'numbered'],
    ] as const;
    const labels = choices.getAllByRole('button').map((el) => el.textContent);
    expect(labels).to.eql(samples.map(([label]) => label));
    expect(pressed()).to.eql('Example list');
    for (const [name, sample] of samples) {
      await act(async () => choices.getByRole('button', { name }).click());
      expect(pressed()).to.eql(name);
      expect(Signal.toObject(p)).to.eql({ ...baseline, sample });
    }
    const reopened = await createDebugSignals();
    expect(Signal.toObject(reopened.props)).to.eql({ ...baseline, sample: 'numbered' });
    await act(async () => panel.getByRole('button', { name: '(reset)' }).click());
    expect(pressed()).to.eql('Example list');
    expect(Signal.toObject(p)).to.eql(defaults);
  });

  it('halo and RTL controls → update the displayed settings', async () => {
    const { debug, Debug } = await setup();
    using res = await TestReact.render(<Debug debug={debug} />);
    const panel = within(res.container);
    const click = (name: string) => act(async () => panel.getByRole('button', { name }).click());
    for (const mode of ['off', 'ring', 'spin']) await click(`marker halo: ${mode}`);
    expect(debug.props.halo.value).to.eql('pulse');
    panel.getByRole('button', { name: 'marker halo: pulse' });
    await click('rtl: false');
    expect(debug.props.rtl.value).to.eql(true);
    panel.getByRole('button', { name: 'rtl: true' });
  });

  it('Markdown sample → renders the formatted build action', async () => {
    const { debug } = await setup();
    const { Root } = await import('../-spec/-ui.Root.tsx');
    debug.props.sample.value = 'markdown';
    using res = await TestReact.render(<Root debug={debug} />);
    const action = within(res.container).getByRole('button', { name: /Run build with production/ });
    expect(action.querySelector('code')?.textContent).to.eql('--release');
  });
});
