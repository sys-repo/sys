import { afterAll, beforeAll, describe, DomMock, expect, it, TestReact } from '../../../-test.ts';
import { Color, Is, Style } from '../common.ts';
import { Bullet } from '../mod.ts';

// CSS declarations and SVG geometry; browser bounds and paint are checked separately.
describe('Bullet halo', () => {
  DomMock.init({ beforeAll, afterAll });

  it('ring → spin adds an arc without resizing the center or its reserved slot', async () => {
    const theme = Color.theme('Light');
    const fill = Color.alpha(Color.GREEN, 0.5);
    using res = await TestReact.render(
      <>
        {(['ring', 'spin'] as const).map((mode) => (
          <Bullet.UI
            key={mode}
            theme={theme.name}
            dot={{ diameter: 8, fill, borderOpacity: 0 }}
            halo={{ mode, gap: 6, layout: mode === 'spin' ? 'reserve' : undefined }}
            style={{ width: 4, height: 5, minWidth: 0, minHeight: 0 }}
          />
        ))}
      </>,
    );
    const [quiet, active] = res.container.children;
    for (const root of [quiet, active]) {
      const center = root.querySelector('div')!;
      const ring = root.querySelector('svg')!;
      const arc = ring.querySelector('[data-part="arc"]');
      // 8px center + 6px clearance and 3px stroke on each side.
      expect(ring.getAttribute('width')).to.eql('26');
      expect(style(root)).to.include({ minWidth: 26, minHeight: 26 });
      expect(style(root).backgroundColor).to.eql(undefined);
      expect(style(center)).to.include({ width: 8, height: 8, backgroundColor: theme.bg });
      expect(style(center.firstElementChild!)).to.include({ backgroundColor: fill });
      expect(style(ring)).to.include({ pointerEvents: 'none', color: theme.fg });
      expect(arc?.getAttribute('stroke')).to.eql(root === active ? Color.GREEN : undefined);
    }
  });

  it('overlay → anchors the out-of-flow ring to the dot, not its padded root', async () => {
    const slot = { width: '0.5em', height: '0.5em', paddingLeft: 4 } as const;
    using res = await TestReact.render(
      <Bullet.UI style={slot} halo={{ mode: 'spin', layout: 'overlay' }} />,
    );
    const root = res.container.firstElementChild!;
    expect(style(root)).to.include(slot);
    expect(style(root).minWidth).to.eql(undefined);
    expect(style(root).minHeight).to.eql(undefined);
    const dot = root.querySelector('div')!;
    expect(style(dot).position).to.eql('relative');
    const ring = dot.querySelector('svg')!;
    expect(style(ring)).to.include({ position: 'absolute', pointerEvents: 'none' });
  });

  it('compact dots keep a 3px stroke; larger haloes stop growing in weight', async () => {
    // Dot diameter, radial gap, stroke (CSS px).
    const sizes = [
      [6, 3, 3],
      [7, 3.5, 3],
      [8, 4, 3],
      [10, 5, 4],
      [16, 6, 5],
      [22, 7, 5],
      [64, 7, 5],
    ];
    for (const [diameter, gap, stroke] of sizes) {
      using res = await TestReact.render(<Bullet.UI dot={{ diameter }} halo={{ mode: 'ring' }} />);
      const ring = res.container.querySelector('svg')!;
      const track = ring.querySelector('[data-part="track"]')!;
      expect(Number(track.getAttribute('stroke-width'))).to.eql(stroke);
      expect(Number(ring.getAttribute('width'))).to.eql(diameter + 2 * (gap + stroke));
    }
  });

  it('thin weight and explicit gap change stroke and clearance independently', async () => {
    // Halo options, radial gap, stroke (CSS px) for an 8px dot.
    const cases = [
      [{ weight: 'thin' }, 4, 2],
      [{ gap: 2 }, 2, 3],
      [{ weight: 'thin', gap: 2 }, 2, 2],
    ] as const;
    for (const [options, gap, stroke] of cases) {
      using res = await TestReact.render(
        <Bullet.UI dot={{ diameter: 8 }} halo={{ mode: 'spin', ...options }} />,
      );
      const ring = res.container.querySelector('svg')!;
      const track = ring.querySelector('[data-part="track"]')!;
      const arc = ring.querySelector('[data-part="arc"]')!;
      expect(Number(track.getAttribute('stroke-width'))).to.eql(stroke);
      expect(Number(arc.getAttribute('stroke-width'))).to.eql(stroke);
      expect(Number(ring.getAttribute('width'))).to.eql(8 + 2 * (gap + stroke));
    }
  });

  it('explicit track paint → full color independent of the contrasting white-dot arc', async () => {
    using res = await TestReact.render(
      <Bullet.UI
        theme='Light'
        dot={{ fill: Color.WHITE }}
        halo={{ mode: 'spin', trackColor: Color.GREEN }}
      />,
    );
    const track = res.container.querySelector('[data-part="track"]')!;
    const arc = res.container.querySelector('[data-part="arc"]')!;
    expect(track.getAttribute('stroke')).to.eql(Color.GREEN);
    expect(Number(track.getAttribute('stroke-opacity') ?? 1)).to.eql(1);
    expect(arc.getAttribute('stroke')).to.eql(Color.theme('Light').fg);
  });
});

function style(el: Element) {
  const selector = `.${el.getAttribute('class')}`;
  const rule = Style.Dom.stylesheet().rules.items.find((e) => e.selector === selector);
  if (Is.nil(rule)) throw new Error(`Missing CSS rule: ${selector}`);
  return rule.style;
}
