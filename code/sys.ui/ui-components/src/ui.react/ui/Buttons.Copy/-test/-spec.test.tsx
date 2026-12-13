import { isValidElement } from 'react';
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
import { contentTransform, mouse } from '../../Button/-test/u.fixture.ts';
import { Debug, type DebugSignals } from '../-spec/-SPEC.Debug.tsx';
import { Is } from '../common.ts';

describe('Buttons.Copy specimen', () => {
  afterAll(DomMock.unpolyfill);

  it('switches to composed Copy and reports writes through the mounted footer', async () => {
    using _storage = storageFixture();
    const writes: string[] = [];
    const nav = navigator;
    const original = Object.getOwnPropertyDescriptor(nav, 'clipboard');
    using cleanup = new DisposableStack();
    cleanup.defer(() => {
      if (!Is.nil(original)) Object.defineProperty(nav, 'clipboard', original);
      else Reflect.deleteProperty(nav, 'clipboard');
    });
    Object.defineProperty(nav, 'clipboard', {
      configurable: true,
      value: {
        writeText(text: string) {
          writes.push(text);
          if (writes.length === 1) return Promise.reject(new Error('Write failed'));
          return Promise.resolve();
        },
      },
    });

    const { default: suite } = await SpecsComponents[`${ns}: Button.Copy`]();
    using host = await hostFixture(suite);
    await host.run();
    const { host: { footer: edge }, size } = host.ctx.toObject().props;
    const renderer = edge.renderer;
    if (Is.nil(renderer)) throw new Error('Missing Copy specimen footer');
    const element = await renderer.fn({ id: renderer.id, state: {}, size });
    if (!isValidElement(element)) throw new Error('Invalid Copy specimen footer');
    using feedback = await TestReact.render(element);
    const footer = () => feedback.container.textContent;
    using panel = await TestReact.render(<Debug debug={await host.debug<DebugSignals>()} />);
    using subject = await TestReact.render(await host.subject());
    const ui = within(subject.container);
    const controls = within(panel.container);
    const select = (name: string) =>
      act(async () => controls.getByRole('button', { name }).click());

    expect(footer()).to.eql('Nothing copied yet');
    await act(async () => ui.getByRole('button', { name: 'Copy' }).click());
    expect(ui.getByRole('status').textContent).to.equal('Copy failed');
    expect(footer()).to.eql('Copy failed');

    await select('Shared (useAction)');
    const labeled = ui.getByRole('button', { name: 'Copy from text button' });
    const alternate = ui.getByRole('button', { name: 'Copy' });
    const text = within(labeled).getByText('Copy from text button');
    const glyph = labeled.querySelector<HTMLElement>('[aria-hidden="true"]');
    if (Is.nil(glyph)) throw new Error('Missing decorative Copy glyph');
    expect(ui.getAllByRole('button', { hidden: true })).to.eql([labeled, alternate]);
    const region = ui.getByRole('status');

    expect(writes).to.eql(['value-1']);
    for (const [target, value] of [[text, 'value-2'], [glyph, 'value-3']] as const) {
      const before = writes.length;
      mouse(target, 'mouseover', { relatedTarget: labeled.ownerDocument.body });
      mouse(target, 'mousedown');
      expect(contentTransform(labeled)).to.eql('translateX(0px) translateY(1px)');
      expect(contentTransform(alternate)).to.eql('none');
      await act(async () => {
        mouse(target, 'mouseup');
        mouse(target, 'click');
      });
      expect(writes.slice(before)).to.eql([value]);
    }
    expect(region.textContent).to.equal('Copied');
    expect(footer()).to.eql('"value-3" copied to clipboard');

    await act(async () => alternate.click());
    expect(writes.slice(3)).to.eql(['value-4']);
    expect(ui.getByRole('status')).to.equal(region);
    expect(footer()).to.eql('"value-4" copied to clipboard');

    await select('(reset)');
    expect(footer()).to.eql('Nothing copied yet');
    expect(ui.getAllByRole('button')).to.have.length(1);
  });
});
