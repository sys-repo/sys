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
} from '../../../-test.ts';
import { Color, D, Is } from '../common.ts';

describe('Bullet specimen', () => {
  afterAll(DomMock.unpolyfill);

  it('Reset → restores the plain Selected sample in the preview and storage', async () => {
    using storage = storageFixture();
    const key = `dev:${D.displayName}`;
    const saved = {
      theme: 'Light',
      size: 22,
      selected: false,
      filled: true,
      filledColor: Color.WHITE,
      selectedColor: Color.RED,
    };
    storage.seed(key, saved);
    const { default: suite } = await SpecsComponents[`${ns}: Bullet`]();
    using host = await hostFixture(suite);
    await host.run();
    expect((await host.subject()).props).to.eql({
      theme: 'Light',
      dot: { diameter: 22, fill: Color.WHITE },
    });

    const { Debug, createDebugSignals } = await import('../-spec/-SPEC.Debug.tsx');
    const debug = await host.debug<ReturnType<typeof createDebugSignals>>();
    debug.props.selected.value = true;
    expect((await host.subject()).props).to.eql({
      theme: 'Light',
      dot: { diameter: 22, fill: Color.RED },
    });
    using panel = await TestReact.render(<Debug debug={debug} />);
    const reset = [...panel.container.querySelectorAll<HTMLElement>('[role="button"]')]
      .find((el) => el.textContent === '(reset)');
    if (Is.nil(reset)) throw new Error('Missing Reset control');
    await act(async () => reset.click());

    expect((await host.subject()).props).to.eql({
      theme: 'Dark',
      dot: { diameter: undefined, fill: Color.BLUE },
    });
    expect(storage.read(key)).to.eql({ theme: 'Dark', selected: true, filled: false });
  });
});
