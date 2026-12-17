import { afterAll, beforeAll, describe, DomMock, expect, it, TestReact } from '../../../-test.ts';
import { Style } from '../common.ts';
import { A, Anchor } from '../mod.ts';

describe('Anchor: underline and caller-owned keyboard focus', () => {
  DomMock.init({ beforeAll, afterAll });

  for (const truncate of [false, true]) {
    it(`truncate=${truncate} → dashed at rest, solid on hover and keyboard focus`, async () => {
      using res = await TestReact.render(
        <>
          <A href='/docs' truncate={truncate}>Docs</A>
          <Anchor.Link href='/guide' truncate={truncate}>Guide</Anchor.Link>
          <Anchor.Button onClick={() => {}} truncate={truncate}>Details</Anchor.Button>
        </>,
      );
      const controls = res.container.querySelectorAll('a, button');
      expect(controls.length).to.eql(3);
      for (const el of controls) {
        const base = declarations(el);
        expect(base?.textDecoration).to.include('underline dashed');
        expect(base?.textUnderlinePosition).to.eql(truncate ? 'auto' : 'under');
        expect(base?.textUnderlineOffset).to.eql(truncate ? '0.15em' : undefined);

        const focus = declarations(el, ':focus-visible');
        const solid = 'underline solid currentColor';
        expect(declarations(el, ':hover')?.textDecoration).to.eql(solid);
        expect(focus?.textDecoration).to.eql(solid);
        expect(focus?.outline).to.eql(
          'var(--sys-anchor-focus-width) solid var(--sys-anchor-focus-rest)',
        );
      }
    });
  }

  it('an inline action honors a replacement indicator or explicit clear', async () => {
    const custom = { outline: '3px dotted red' };
    for (const focus of [custom, undefined]) {
      using res = await TestReact.render(
        <Anchor.Button onClick={() => {}} style={{ ':focus-visible': focus }}>Open</Anchor.Button>,
      );
      expect(declarations(res.container.querySelector('button')!, ':focus-visible')).to.eql(focus);
    }
  });
});

function declarations(el: Element, state = '') {
  return Style.Dom.stylesheet().rules.items.find((rule) => {
    return rule.selector === `.${el.className}${state}` && !rule.rule.startsWith('@media');
  })?.style;
}
