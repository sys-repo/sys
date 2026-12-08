import React from 'react';
import { afterAll, beforeAll, describe, DomMock, expect, it, TestReact } from '../../../-test.ts';
import { Color, Is, Style } from '../common.ts';
import { Bullet } from '../mod.ts';

// Paint declarations only; visual prominence needs a real browser.
describe('Bullet border opacity', () => {
  DomMock.init({ beforeAll, afterAll });

  it('theme defaults and explicit overrides, including zero → border-only paint', async () => {
    for (const [theme, alpha] of [['Light', 0.16], ['Dark', 0.22]] as const) {
      const palette = Color.theme(theme);
      const res = await TestReact.render(
        <>
          <Bullet.UI theme={theme} />
          <Bullet.UI theme={theme} dot={{ borderOpacity: 0 }} />
          <Bullet.UI theme={theme} dot={{ borderOpacity: 0.28 }} />
          <Bullet.UI theme={theme} dot={{ fill: Color.alpha(palette.fg, 0.16) }} />
          <Bullet.UI theme={theme} dot={{ fill: Color.BLUE, colorTransition: 180 }} />
        </>,
      );
      try {
        const paints = [...res.container.children].map((el) => paint(el.firstElementChild!));
        expect(paints.map((style) => style.border)).to.eql(
          [alpha, 0, 0.28, alpha, alpha].map((a) => `solid 1px ${Color.alpha(palette.fg, a)}`),
        );
        expect(paints.map((style) => style.backgroundColor)).to.eql([
          palette.bg,
          palette.bg,
          palette.bg,
          Color.alpha(palette.fg, 0.16),
          Color.BLUE,
        ]);
        const translucent = res.container.children[3];
        expect(paint(translucent).backgroundColor).to.eql(palette.bg);
        expect(paints[3].transition).to.eql(undefined);
        expect(paints[4].transition).to.eql('background-color 180ms ease');
      } finally {
        React.act(() => res.dispose());
      }
    }
  });

  it('resolves mixed legacy and dot inputs per field, including zero', async () => {
    const legacy = { selected: true, selectedColor: Color.RED, size: 22, colorTransition: 180 };
    using res = await TestReact.render(
      <>
        <Bullet.UI {...legacy} dot={{ diameter: 16 }} />
        <Bullet.UI {...legacy} dot={{ fill: Color.GREEN, colorTransition: 0 }} />
      </>,
    );
    const [sized, painted] = res.container.children;
    expect(paint(sized).width).to.eql(16);
    expect(paint(sized.firstElementChild!)).to.include({
      backgroundColor: Color.RED,
      transition: 'background-color 180ms ease',
    });
    expect(paint(painted).width).to.eql(22);
    expect(paint(painted.firstElementChild!).backgroundColor).to.eql(Color.GREEN);
    expect(paint(painted.firstElementChild!).transition).to.eql(undefined);
  });
});

/** Inspect the emitted paint without depending on mock CSS color normalization. */
function paint(el: Element) {
  const rule = Style.Dom.stylesheet().rules.items.find(({ selector }) => {
    return selector === `.${el.className}`;
  });
  if (Is.nil(rule)) throw new Error(`Missing CSS rule: ${el.className}`);
  return rule.style;
}
