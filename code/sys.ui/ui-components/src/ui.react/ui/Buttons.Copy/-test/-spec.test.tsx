import { isValidElement } from 'react';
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
import { Debug, type DebugSignals } from '../-spec/-SPEC.Debug.tsx';
import { Is } from '../common.ts';

describe('Buttons.Copy specimen', () => {
  afterAll(DomMock.unpolyfill);

  it('managed failure → shared success: the footer reports the settled write', async () => {
    using _storage = storageFixture();
    const pending = Promise.withResolvers<void>();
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
          return writes.length === 1 ? Promise.reject(new Error('Write failed')) : pending.promise;
        },
      },
    });

    const { default: suite } = await SpecsComponents[`${ns}: Button.Copy`]();
    using host = await hostFixture(suite);
    await host.run();
    const footer = async () => {
      const { host: { footer }, size } = host.ctx.toObject().props;
      const renderer = footer.renderer;
      if (Is.nil(renderer)) throw new Error('Missing Copy specimen footer');
      const element = await renderer.fn({ id: renderer.id, state: {}, size });
      if (!isValidElement(element)) throw new Error('Invalid Copy specimen footer');
      return renderToStaticMarkup(element);
    };
    using panel = await TestReact.render(<Debug debug={await host.debug<DebugSignals>()} />);
    const controls = within(panel.container);
    const select = (name: string) =>
      act(async () => controls.getByRole('button', { name }).click());

    expect(await footer()).to.include('No copy yet');
    {
      using managed = await TestReact.render(await host.subject());
      const ui = within(managed.container);
      await act(async () => ui.getByRole('button', { name: 'Copy' }).click());
      expect(ui.getByRole('status').textContent).to.equal('Copy failed');
      expect(await footer()).to.include('Copy failed');
    }
    await select('Shared (useAction)');
    {
      using shared = await TestReact.render(await host.subject());
      const ui = within(shared.container);
      await act(async () => ui.getByRole('button', { name: 'Copy from text button' }).click());
      await act(async () => ui.getByRole('button', { name: 'Copy' }).click());
      expect(writes).to.have.length(2);
      expect(ui.getByRole('status').textContent).to.equal('');
      expect(await footer()).to.include('Copy failed');
      await act(async () => pending.resolve());
      expect(ui.getByRole('status').textContent).to.equal('Copied');
      expect(await footer()).to.include(`${writes[1]} copied`);
    }

    await select('(reset)');
    expect(await footer()).to.include('No copy yet');
    using reset = await TestReact.render(await host.subject());
    expect(within(reset.container).getAllByRole('button')).to.have.length(1);
  });
});
