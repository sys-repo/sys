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
import { Color, D, type t } from '../common.ts';
import { Bullet } from '../mod.ts';

describe('Bullet specimen', () => {
  afterAll(DomMock.unpolyfill);

  it('saved paint → independent center choices, reference rings and Reset', async () => {
    using storage = storageFixture();
    const key = `dev:${D.displayName}`;
    storage.seed(key, {
      theme: 'Light',
      size: 22,
      halo: 'spin',
      selected: false,
      filled: true,
      filledColor: Color.WHITE,
      selectedColor: Color.RED,
    });
    const { default: suite } = await SpecsComponents[`${ns}: Bullet`]();
    using host = await hostFixture(suite);
    await host.run();
    const expectMark = async (props: t.Bullet.Props) => {
      const actual = renderToStaticMarkup(await host.subject());
      expect(actual).to.eql(renderToStaticMarkup(<Bullet.UI {...props} />));
    };
    const spin = { mode: 'spin' } as const;
    const ring = { mode: 'ring' } as const;
    await expectMark({ theme: 'Light', dot: { diameter: 22, fill: Color.WHITE }, halo: spin });
    expect(storage.read(key)).to.eql({
      theme: 'Light',
      diameter: 22,
      halo: 'spin',
      paint: Color.WHITE,
    });

    const { Debug, createDebugSignals } = await import('../-spec/-SPEC.Debug.tsx');
    const debug = await host.debug<ReturnType<typeof createDebugSignals>>();
    using panel = await TestReact.render(<Debug debug={debug} />);
    const controls = within(panel.container);
    const click = (name: string) => act(async () => controls.getByRole('button', { name }).click());

    await click('Muted fill');
    await click('theme: Light');
    const muted = Color.alpha(Color.theme('Dark').fg, 0.16);
    await expectMark({ theme: 'Dark', dot: { diameter: 22, fill: muted }, halo: spin });

    await click('theme: Dark');
    await click('Green · solid ring');
    await expectMark({
      theme: 'Light',
      dot: { fill: Color.GREEN },
      halo: { ...ring, trackColor: Color.GREEN },
    });
    await click('halo: solid');
    await expectMark({ theme: 'Light', dot: { fill: Color.GREEN }, halo: spin });
    await click('halo: spin');
    await expectMark({
      theme: 'Light',
      dot: { fill: Color.GREEN },
      halo: { mode: 'pulse', trackColor: Color.GREEN },
    });
    await click('halo: pulse');
    await click('halo.layout: (undefined) ← default: reserve');
    await expectMark({ theme: 'Light', dot: { fill: Color.GREEN } });
    await click('Yellow · spinning ring');
    const layout = 'overlay' as const;
    await expectMark({ theme: 'Light', dot: { fill: Color.YELLOW }, halo: { ...spin, layout } });
    expect(createDebugSignals().props.haloLayout.value).to.eql(layout);
    await click('White · quiet ring');
    await expectMark({ theme: 'Light', dot: { fill: Color.WHITE }, halo: { ...ring, layout } });

    await click('Blue · pulsing ring');
    await expectMark({
      theme: 'Light',
      dot: { fill: Color.BLUE },
      halo: { mode: 'pulse', layout, trackColor: Color.BLUE },
    });

    await click('(reset)');
    await expectMark({ theme: 'Dark', dot: { fill: Color.BLUE } });
    expect(storage.read(key)).to.eql({ theme: 'Dark', paint: Color.BLUE });
  });
});
