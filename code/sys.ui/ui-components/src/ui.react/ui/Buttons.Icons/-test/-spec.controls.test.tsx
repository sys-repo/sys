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
import { key } from '../../Button/-test/u.fixture.ts';
import { D, type t } from '../common.ts';
import { IconButtons } from '../mod.ts';
import type { DebugSignals } from '../-spec/-SPEC.Debug.tsx';

const storageKey = `dev:${D.displayName}`;

describe('Buttons.Icons specimen', () => {
  afterAll(DomMock.unpolyfill);

  it('ignores legacy choices and keeps the picker, subject, and reset local to each opening', async () => {
    using storage = storageFixture();
    storage.seed(storageKey, { theme: 'Light', debug: true, show: 'Tools' });
    const { default: suite } = await SpecsComponents[`${ns}: Buttons.Icons`]();
    const { Debug } = await import('../-spec/-SPEC.Debug.tsx');
    using a = await hostFixture(suite);
    await a.run();
    using b = await hostFixture(suite);
    await b.run();

    const panel = async (host: typeof a) =>
      TestReact.render(<Debug debug={await host.debug<DebugSignals>()} />);
    const subject = async (host: typeof a) => renderToStaticMarkup(await host.subject());
    function icon(name: keyof typeof IconButtons, theme: t.CommonTheme, debug: boolean) {
      const Icon = IconButtons[name];
      return renderToStaticMarkup(<Icon theme={theme} debug={debug} />);
    }
    using aPanel = await panel(a);
    using bPanel = await panel(b);
    const aView = within(aPanel.container);
    const bView = within(bPanel.container);
    const choice = (view: typeof aView, name: string) => view.getByRole('button', { name });
    const pressed = (view: typeof aView) =>
      within(view.getByRole('list')).getByRole('button', { pressed: true }).textContent;

    const options = within(aView.getByRole('list')).getAllByRole('button');
    expect(options.map((el) => el.textContent)).to.eql([
      'Close',
      'Tick',
      'Face',
      'MicOn',
      'MicOff',
      'Settings',
    ]);
    expect(IconButtons).not.to.have.property('Tools');
    expect(pressed(aView)).to.eql('Close');
    expect(pressed(bView)).to.eql('Close');
    expect(await subject(a)).to.eql(icon('Close', 'Light', true));

    await act(() => choice(aView, 'Tick').click());
    expect(pressed(aView)).to.eql('Tick');
    expect(pressed(bView)).to.eql('Close');
    expect(await subject(a)).to.eql(icon('Tick', 'Light', true));

    const settings = choice(bView, 'Settings');
    await act(() => {
      settings.focus();
      key(settings, 'keydown', ' ');
      key(settings, 'keyup', ' ');
    });
    expect(pressed(bView)).to.eql('Settings');
    expect(await subject(b)).to.eql(icon('Settings', 'Light', true));

    await act(() => choice(aView, '(reset)').click());
    expect(pressed(aView)).to.eql('Close');
    expect(pressed(bView)).to.eql('Settings');
    expect(await subject(a)).to.eql(icon('Close', 'Dark', false));
    choice(aView, 'theme: Dark');
    choice(aView, 'debug: false');

    await act(() => choice(bView, 'theme: Dark').click());
    await b.controller.load.fire(suite);
    await b.run();
    using reopened = await panel(b);
    const view = within(reopened.container);
    expect(pressed(view)).to.eql('Close');
    choice(view, 'theme: Light');
    expect(await subject(b)).to.eql(icon('Close', 'Light', false));
    expect(storage.read(storageKey)).to.include({ theme: 'Light', debug: false });
  });
});
