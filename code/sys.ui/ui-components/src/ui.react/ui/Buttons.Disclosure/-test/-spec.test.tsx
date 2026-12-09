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

describe('Buttons.Disclosure specimen', () => {
  afterAll(DomMock.unpolyfill);

  it('collapsed → expanded: the subject is only the icon button', async () => {
    using _storage = storageFixture();
    const { default: suite } = await SpecsComponents[`${ns}: Buttons.Disclosure`]();
    using host = await hostFixture(suite);
    await host.run();
    using view = await TestReact.render(await host.subject());

    function button(expanded: boolean) {
      const control = within(view.container).getByRole('button', { expanded });
      expect(Array.from(view.container.children)).to.eql([control]);
      expect(view.container.textContent).to.eql('');
      return control;
    }
    await act(() => button(false).click());
    button(true);
  });
});
