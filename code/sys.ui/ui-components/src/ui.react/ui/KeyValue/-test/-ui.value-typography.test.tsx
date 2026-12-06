import React from 'react';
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
import type { t } from '../common.ts';
import { KeyValue } from '../mod.ts';
import { firstChild, selectElement } from './u.fixture.cursor.ts';

const sizes = [
  { size: 'xs', base: '10px', mono: '10px' },
  { size: 'sm', base: '11px', mono: '10px' },
  { size: 'md', base: '13px', mono: '12px' },
] as const;

const items: t.KeyValue.Item[] = [
  { k: 'Port', v: 1234, mono: true },
  { k: 'Origin', v: 'https://example.com:1234/', href: true },
  { k: 'Name', v: 'Example service', mono: false },
  { k: 'Host', v: <span>localhost</span>, mono: true },
  { k: 'Help', v: <a href='/help'>/help</a>, mono: true },
];

describe('KeyValue.UI: value typography', () => {
  DomMock.init({ beforeAll, afterAll });

  for (const truncate of [true, false]) {
    it(`truncate=${truncate}: clips only plain cells and generated text links when enabled`, async () => {
      using res = await TestReact.render(
        <KeyValue.UI
          truncate={truncate}
          items={[
            { k: 'Link', v: 'https://example.com', href: true },
            { k: 'Text', v: 'Plain text', href: true },
            { k: 'Rich', v: <strong>Rich label</strong>, href: '#rich' },
            { k: 'Native', v: <a href='#native'>Native link</a>, href: '#ignored' },
          ]}
        />,
      );
      const root = firstChild(res.container);
      const link = selectElement(root, 'a[href="https://example.com"]');
      const rich = selectElement(root, 'a[href="#rich"]');
      const native = selectElement(root, 'a[href="#native"]');
      const plain = [...root.querySelectorAll('div')].find((el) =>
        el.textContent === 'Plain text'
      )!;
      const style = (el: Element) => window.getComputedStyle(el);
      const ellipsizes = (el: Element) => style(el).textOverflow === 'ellipsis';

      expect([...root.querySelectorAll('a')]).to.eql([link, rich, native]);
      expect(plain.querySelector('a')).to.eql(null);
      expect(ellipsizes(plain)).to.eql(truncate);
      expect(style(link.parentElement!).overflow || 'visible').to.eql('visible');
      expect(style(link).maxWidth || 'none').to.eql(truncate ? '100%' : 'none');
      expect(style(link).overflow || 'visible').to.eql(truncate ? 'hidden' : 'visible');
      expect(ellipsizes(link)).to.eql(truncate);
      expect(rich.querySelector('strong')?.textContent).to.eql('Rich label');
      expect(style(rich).maxWidth || 'none').to.eql('none');
      expect(ellipsizes(rich)).to.eql(false);
      expect(ellipsizes(native)).to.eql(false);
    });
  }

  for (const kind of ['spaced', 'table'] as const) {
    for (const { size, base, mono } of sizes) {
      for (const globalMono of [false, true]) {
        it(`${kind} ${size}, mono=${globalMono}: sizes only owned mono values`, async () => {
          const res = await TestReact.render(
            <KeyValue.UI items={items} layout={{ kind }} size={size} mono={globalMono} />,
          );
          try {
            const root = firstChild(res.container);
            const rows = [...root.children].map((shell) => {
              const row = selectElement(shell as HTMLElement, ':scope > div');
              return [...row.children].map((cell) => window.getComputedStyle(cell).fontSize);
            });
            expect(window.getComputedStyle(root).fontSize).to.eql(base);
            expect(rows).to.eql([
              [base, mono], // Numeric value, row opts in.
              [base, globalMono ? mono : base], // Generated link inherits the setting.
              [base, base], // Row opts out.
              [base, base], // Caller-rendered element.
              [base, base], // Caller-rendered anchor.
            ]);
            const link = selectElement(root, 'a[href="https://example.com:1234/"]');
            expect(window.getComputedStyle(link).fontSize).to.eql(globalMono ? mono : base);
          } finally {
            act(() => res.dispose());
          }
        });
      }
    }
  }
});
