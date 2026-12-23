import {
  afterAll,
  beforeAll,
  describe,
  DomMock,
  expect,
  it,
  TestReact,
  within,
} from '../../../-test.ts';
import type { t } from '../common.ts';
import { KeyValue } from '../mod.ts';
import { firstChild } from './u.fixture.cursor.ts';

// Both renderers forward the mono default and row overrides. Only xs has a size floor.
const cases = [
  { kind: 'spaced', size: 'sm', mono: false, base: '11px', compact: '10px' },
  { kind: 'spaced', size: 'md', mono: true, base: '13px', compact: '12px' },
  { kind: 'table', size: 'sm', mono: true, base: '11px', compact: '10px' },
  { kind: 'table', size: 'md', mono: false, base: '13px', compact: '12px' },
  { kind: 'table', size: 'xs', mono: true, base: '10px', compact: '10px' },
] as const;

const typography: t.KeyValue.Item.Row[] = [
  { k: 'Port', v: 1234, mono: true },
  { k: 'Origin', v: 'https://example.com:1234/', href: true },
  { k: 'Name', v: 'Example service', mono: false },
  { k: 'Host', v: <span>localhost</span>, mono: true },
  { k: 'Help', v: <a href='/help'>/help</a>, mono: true },
];
const truncation: t.KeyValue.Item[] = [
  { k: 'Link', v: 'https://example.com', href: true },
  { k: 'Text', v: 'Plain text', href: true },
  { k: 'Rich', v: <strong>Rich label</strong>, href: '#rich' },
  { k: 'Native', v: <a href='#native'>Native link</a>, href: '#ignored' },
];

function style(el: Element) {
  return el.ownerDocument.defaultView!.getComputedStyle(el);
}

describe('KeyValue.UI: value typography', () => {
  DomMock.init({ beforeAll, afterAll });

  for (const truncate of [true, false]) {
    it(`truncate=${truncate} → only plain text and generated text links may ellipsize`, async () => {
      using res = await TestReact.render(<KeyValue.UI items={truncation} truncate={truncate} />);
      const view = within(res.container);
      const link = view.getByRole('link', { name: 'https://example.com' });
      const rich = view.getByRole('link', { name: 'Rich label' });
      const native = view.getByRole('link', { name: 'Native link' });
      const plain = view.getByText('Plain text');
      const ellipsizes = (el: Element) => style(el).textOverflow === 'ellipsis';

      expect(view.getAllByRole('link').map((a) => a.getAttribute('href'))).to.eql([
        'https://example.com',
        '#rich',
        '#native',
      ]);
      expect(ellipsizes(plain)).to.equal(truncate);
      expect(style(link.parentElement!).overflow || 'visible').to.equal('visible');
      expect(style(link).maxWidth || 'none').to.equal(truncate ? '100%' : 'none');
      expect(style(link).overflow || 'visible').to.equal(truncate ? 'hidden' : 'visible');
      expect(ellipsizes(link)).to.equal(truncate);
      expect(rich.querySelector('strong')?.textContent).to.equal('Rich label');
      expect(style(rich).maxWidth || 'none').to.equal('none');
      expect(ellipsizes(rich)).to.equal(false);
      expect(ellipsizes(native)).to.equal(false);
    });
  }

  for (const { kind, size, mono, base, compact } of cases) {
    it(`${kind} ${size}, mono=${mono} → compact font only on owned mono values`, async () => {
      const props = { items: typography, layout: { kind }, size, mono };
      using res = await TestReact.render(<KeyValue.UI {...props} />);
      expectFontSizes(firstChild(res.container), base, compact, mono ? compact : base);
    });
  }
});

function expectFontSizes(root: HTMLElement, base: string, compact: string, inherited: string) {
  const view = within(root);
  const pair = (label: string) => {
    const key = view.getByText(label);
    return [style(key).fontSize, style(key.nextElementSibling!).fontSize];
  };
  const link = view.getByRole('link', { name: 'https://example.com:1234/' });

  expect(style(root).fontSize).to.equal(base);
  expect(pair('Port')).to.eql([base, compact]);
  expect(pair('Origin')).to.eql([base, inherited]);
  expect(pair('Name')).to.eql([base, base]);
  expect(pair('Host')).to.eql([base, base]);
  expect(pair('Help')).to.eql([base, base]);
  expect(style(link).fontSize).to.equal(inherited);
}
