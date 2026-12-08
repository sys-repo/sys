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
            halo={{ mode, gap: 6 }}
            style={{ width: 4, height: 5, minWidth: 0, minHeight: 0 }}
          />
        ))}
      </>,
    );
    const [quiet, active] = res.container.children;
    for (const root of [quiet, active]) {
      const center = root.querySelector('div')!;
      const ring = root.querySelector('svg')!;
      const track = ring.querySelector('[data-part="track"]')!;
      const arc = ring.querySelector('[data-part="arc"]');
      const outer = Number(ring.getAttribute('width'));
      const opening = 2 * Number(track.getAttribute('r')) -
        Number(track.getAttribute('stroke-width'));

      expect(opening).to.eql(8 + 2 * 6);
      expect(style(root)).to.include({ minWidth: outer, minHeight: outer });
      expect(style(root).backgroundColor).to.eql(undefined);
      expect(style(center)).to.include({ width: 8, height: 8, backgroundColor: theme.bg });
      expect(style(center.firstElementChild!)).to.include({ backgroundColor: fill });
      expect(style(ring)).to.include({ pointerEvents: 'none', color: theme.fg });
      expect(arc?.getAttribute('stroke')).to.eql(root === active ? Color.GREEN : undefined);
    }
    expect(style(active).minWidth).to.eql(style(quiet).minWidth);
  });

  it('default, reference and large dots → preserve center size with a bounded gap and stroke', async () => {
    for (const [diameter, gap, stroke] of [[8, 4, 3], [10, 5, 4], [64, 7, 5]]) {
      using res = await TestReact.render(<Bullet.UI dot={{ diameter }} halo={{ mode: 'ring' }} />);
      const ring = res.container.querySelector('svg')!;
      const track = ring.querySelector('[data-part="track"]')!;
      expect(Number(track.getAttribute('stroke-width'))).to.eql(stroke);
      expect(Number(ring.getAttribute('width'))).to.eql(diameter + 2 * (gap + stroke));
    }
  });

  it('white center → foreground arc against the neutral track', async () => {
    using res = await TestReact.render(
      <Bullet.UI theme='Light' dot={{ fill: Color.WHITE }} halo={{ mode: 'spin' }} />,
    );
    const arc = res.container.querySelector('[data-part="arc"]')!;
    expect(arc.getAttribute('stroke')).to.eql(Color.theme('Light').fg);
  });
});

function style(el: Element) {
  const selector = `.${el.getAttribute('class')}`;
  const rule = Style.Dom.stylesheet().rules.items.find((e) => e.selector === selector);
  if (Is.nil(rule)) throw new Error(`Missing CSS rule: ${selector}`);
  return rule.style;
}
