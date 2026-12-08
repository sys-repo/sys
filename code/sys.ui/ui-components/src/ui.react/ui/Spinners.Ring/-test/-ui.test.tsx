import { useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { RingSpinner } from '@sys/ui-components/react/spinners/ring';
import {
  act,
  afterAll,
  beforeAll,
  describe,
  DomMock,
  expect,
  it,
  TestReact,
} from '../../../-test.ts';
import { Color, Is, Style, type t } from '../common.ts';

const { UI: Ring } = RingSpinner;

describe('Spinners.Ring: first paint', () => {
  it('renders a full track and a visible arc before effects', () => {
    const markup = renderToStaticMarkup(<Ring />);
    const [track, arc] = markup.match(/<circle\b[^>]*>/g) ?? [];
    expect(markup).to.include('width="22"').and.to.include('height="22"');
    expect(markup).to.include('aria-hidden="true"').and.to.include('focusable="false"');
    expect(markup).to.include('fill="none"');
    expect(track).to.include('stroke="currentColor"').and.not.to.include('stroke-dasharray');
    expect(arc).to.include('stroke="currentColor"').and.to.include('stroke-dasharray');
  });

  it('uses default diameter and optical thickness for invalid dimensions', () => {
    const defaultSize = renderToStaticMarkup(<Ring diameter={0} thickness={-1} />);
    const largeSize = renderToStaticMarkup(<Ring diameter={88} thickness={Infinity} />);
    expect(defaultSize).to.include('viewBox="0 0 22 22"').and.to.include('stroke-width="2.5"');
    expect(largeSize).to.include('viewBox="0 0 88 88"').and.to.include('stroke-width="5"');
  });

  it('removes only the arc and ignores its paint when absent', () => {
    for (const arcColor of [undefined, 'red']) {
      const markup = renderToStaticMarkup(<Ring arc={false} arcColor={arcColor} />);
      const circles = markup.match(/<circle\b[^>]*>/g) ?? [];
      expect(circles).to.have.length(1);
      expect(circles[0]).to.include('stroke="currentColor"').and.not.to.include('stroke-dasharray');
    }
  });

  it('explicit mode wins; pulse first paints a full-strength, undashed track', () => {
    const paint = 'rgba(20, 90, 180, 0.65)';
    for (const trackColor of [undefined, paint]) {
      const markup = renderToStaticMarkup(
        <Ring mode='pulse' arc={true} arcColor='red' trackColor={trackColor} />,
      );
      const circles = markup.match(/<circle\b[^>]*>/g) ?? [];
      expect(circles).to.have.length(1);
      expect(circles[0]).to.include(`stroke="${trackColor ?? 'currentColor'}"`);
      expect(circles[0]).to.include('stroke-opacity="1"').and.not.to.include('stroke-dasharray');
    }
    expect(renderToStaticMarkup(<Ring mode='spin' arc={false} />)).to.include('data-part="arc"');
    expect(renderToStaticMarkup(<Ring mode='ring' arc={true} />)).not.to.include('data-part="arc"');
  });
});

describe('Spinners.Ring: geometry, paint and motion', () => {
  DomMock.init({ beforeAll, afterAll });

  it('fits both strokes inside the footprint and leaves the requested opening', async () => {
    const fixtures = [
      { diameter: 22, thickness: 3, opening: 16 },
      { diameter: 82, thickness: 5, opening: 72 },
    ];
    const res = await TestReact.render(
      <>
        {fixtures.map(({ diameter, thickness }) => (
          <Ring key={diameter} diameter={diameter} thickness={thickness} />
        ))}
      </>,
    );
    try {
      const rings = res.container.querySelectorAll('svg');
      expect(rings).to.have.length(fixtures.length);
      rings.forEach((svg, i) => {
        const { diameter, thickness, opening } = fixtures[i];
        expect(svg.getAttribute('width')).to.eql(String(diameter));
        expect(svg.getAttribute('height')).to.eql(String(diameter));
        expect(svg.getAttribute('viewBox')).to.eql(`0 0 ${diameter} ${diameter}`);
        const circles = svg.querySelectorAll('circle');
        expect(circles).to.have.length(2);
        for (const circle of circles) {
          const r = Number(circle.getAttribute('r'));
          const width = Number(circle.getAttribute('stroke-width'));
          expect(circle.getAttribute('cx')).to.eql(String(diameter / 2));
          expect(circle.getAttribute('cy')).to.eql(String(diameter / 2));
          expect(width).to.eql(thickness);
          expect(2 * r + width).to.eql(diameter);
          expect(2 * r - width).to.eql(opening);
        }
      });
    } finally {
      act(() => res.dispose());
    }
  });

  it('resolves foreground and overrides only the requested paint', async () => {
    const res = await TestReact.render(
      <>
        <Ring />
        <Ring theme='Dark' arcColor='gold' />
        <Ring theme='Dark' trackColor='blue' style={{ color: 'rebeccapurple' }} />
      </>,
    );
    try {
      const [inherited, themed, styled] = res.container.querySelectorAll('svg');
      expect(color(inherited)).to.eql(undefined);
      expect(color(themed)).to.eql(Color.theme('Dark').fg);
      expect(color(styled)).to.eql('rebeccapurple');

      const [defaultTrack, paintedArc] = themed.querySelectorAll('circle');
      const [paintedTrack, defaultArc] = styled.querySelectorAll('circle');
      expect(defaultTrack.getAttribute('stroke')).to.eql('currentColor');
      const opacity = Number(defaultTrack.getAttribute('stroke-opacity'));
      expect(opacity).to.be.greaterThan(0).and.lessThan(1);
      expect(paintedArc.getAttribute('stroke')).to.eql('gold');
      expect(paintedTrack.getAttribute('stroke')).to.eql('blue');
      expect(Number(paintedTrack.getAttribute('stroke-opacity') ?? 1)).to.eql(1);
      expect(defaultArc.getAttribute('stroke')).to.eql('currentColor');
    } finally {
      act(() => res.dispose());
    }
  });

  it('motion declarations target only the spin arc and pulse track, even after a mode switch', async () => {
    function Fixture() {
      const [mode, setMode] = useState<t.RingSpinner.Mode>('pulse');
      return (
        <>
          <Ring mode='ring' />
          <Ring mode='spin' />
          <Ring mode={mode} />
          <button onClick={() => setMode('spin')}>Spin</button>
        </>
      );
    }
    using view = await TestReact.render(<Fixture />);
    const rings = [...view.container.querySelectorAll('svg')];
    const targets = () => {
      const rules = Style.Dom.stylesheet().rules.items.filter((e) => !Is.nil(e.style.animation));
      return rings.map((svg) => {
        const elements = [svg, ...svg.querySelectorAll('circle')];
        return elements.filter((el) => {
          const matched = rules.filter((e) => el.matches(e.selector));
          for (const { rule } of matched) {
            expect(rule).to.include('@media (prefers-reduced-motion: no-preference)');
          }
          return matched.length > 0;
        }).map((el) => el.getAttribute('data-part') ?? 'root');
      });
    };
    expect(targets()).to.eql([[], ['arc'], ['track']]);
    act(() => view.container.querySelector('button')!.click());
    expect(targets()).to.eql([[], ['arc'], ['arc']]);
  });
});

function color(svg: SVGSVGElement) {
  const selector = `.${svg.getAttribute('class')}`;
  const rule = Style.Dom.stylesheet().rules.items.find((e) => e.selector === selector);
  if (Is.nil(rule)) throw new Error('Missing indicator root style.');
  return rule.style.color;
}
