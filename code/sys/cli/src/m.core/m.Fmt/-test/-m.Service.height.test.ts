import { c, describe, expect, it, Str, type t } from '../../../-test.ts';
import { TerminalLink } from '../../../m.testing/mod.ts';
import { Fmt, stripAnsi } from '../../mod.ts';
import { formatListWith } from '../m/m.Service.ts';
import {
  type composeServiceText,
  serviceLayout,
  type ServiceTextPart,
} from '../u.service/u.layout.ts';

const services: t.CliFormat.Service.Input[] = ['A', 'B'].map((name) => ({
  name,
  module: `module-${name}`,
  status: { state: 'ready', urls: [{ href: `https://${name.toLowerCase()}.test/` }] },
}));

const render = (maxRows?: number) =>
  Fmt.Service.formatList(services, { width: 44, urlHyperlinks: true, maxRows });

describe('Cli.Fmt.Service height', () => {
  it('keeps service identities before access URLs, and access URLs before details', () => {
    const full = render();
    const [a, moduleA, urlA, rule, b, moduleB, urlB] = full.split('\n');
    expect(stripAnsi(a)).to.eql('service   A');
    expect(stripAnsi(b)).to.eql('service   B');
    for (const [row, href] of [[urlA, 'https://a.test/'], [urlB, 'https://b.test/']]) {
      expect(stripAnsi(TerminalLink.label(row, new URL(href)) ?? '')).to.eql(href);
    }
    const expected = [
      [],
      [a + Fmt.omission(' +1 more')],
      [a, b],
      [a, urlA, b],
      [a, urlA, b, urlB],
      [a, moduleA, urlA, b, urlB],
      [a, moduleA, urlA, b, moduleB, urlB],
      [a, moduleA, urlA, rule, b, moduleB, urlB],
    ];
    const budgets = [...expected.entries()];
    expect(render(budgets.length)).to.eql(full);
    for (const [maxRows, lines] of [...budgets.toReversed(), ...budgets]) {
      const text = render(maxRows);
      expect(text).to.eql(lines.join('\n'));
      for (const line of text.split('\n')) expect(Fmt.Text.Width.measure(line)).to.be.at.most(44);
    }
  });

  it('chooses the limit from one fit, counting authored lines but not dividers', () => {
    let detailCalls = 0;
    const inputs: t.CliFormat.Service.Input[] = [
      {
        name: 'A',
        status: { state: 'ready', details: [{ label: 'detail', value: 'plain' }] },
        presentation: {
          formatDetail() {
            detailCalls += 1;
            return 'one\n\nthree';
          },
        },
      },
      { name: 'B' },
    ];
    const counts: number[] = [];
    const text = Fmt.Service.formatList(inputs, {
      width: 40,
      maxRows(count) {
        counts.push(count);
        return count - 1;
      },
    });
    expect(counts).to.eql([5]);
    expect(detailCalls).to.eql(1);
    expect(text).to.eql(Fmt.Service.formatList(inputs, { width: 40, maxRows: 4 }));
  });

  it('promotes the first valid URL, not the first clickable or URL-looking field', () => {
    const href = 'https://example.test/long/path/with/query?q=a#top';
    const inputs: t.CliFormat.Service.Input[] = [
      {
        name: 'A',
        status: {
          state: 'ready',
          urls: [{ href: 'not a url' }, { href: 'ftp://files.test/' }, { href }],
        },
      },
      {
        name: 'B',
        status: { state: 'ready', details: [{ label: 'url', value: 'https://detail.test/' }] },
      },
    ];
    const render = (maxRows?: number) =>
      Fmt.Service.formatList(inputs, { width: 32, maxRows, urlHyperlinks: true });
    const full = render();
    expect(render(7)).to.eql(full);
    expect(stripAnsi(full)).to.include('invalid URL');
    const four = render(4);
    expect(TerminalLink.label(four, new URL(href))).not.to.eql(undefined);
    expect(four).not.to.include('invalid URL');
    expect(stripAnsi(four).split('\n')[1]).to.match(/^ url +ftp:\/\/files\.test\/$/);
    const three = render(3);
    expect(stripAnsi(three)).to.eql(Str.dedent(`
      service   A
       url      ftp://files.test/
      service   B
    `));
    expect(three).not.to.include(TerminalLink.prefix);
    expect(stripAnsi(render(2))).to.eql(Str.dedent(`
      service   A
      service   B
    `));
  });

  it('aligns marked and unmarked URLs across services, including a restored url label', () => {
    const urls = ['invalid', 'http://a.test/', 'http://b.test/', 'http://c.test/'];
    const inputs: t.CliFormat.Service.Input[] = [
      {
        name: 'A',
        status: {
          state: 'ready',
          urls: urls.map((href) => ({ href })),
          details: [{ label: 'capabilities', value: 'list' }],
        },
        urlDisplay: { mark: (href) => href !== urls[3] },
      },
      { ...services[1], urlDisplay: { mark: () => true } },
    ];
    const render = (width: number, maxRows?: number) =>
      Fmt.Service.formatList(inputs, { width, maxRows, urlHyperlinks: true });
    expect(stripAnsi(render(50))).to.contain(' capabilities    list');
    for (const width of [12, 50]) {
      for (const maxRows of [undefined, 6]) {
        const output = render(width, maxRows);
        const [title] = output.split('\n', 1);
        const column = Fmt.Text.Width.measure(stripAnsi(title).split('A')[0]);
        const prefixes = textBeforeHyperlinks(output).map(stripAnsi);
        expect(prefixes.map((prefix) => Fmt.Text.Width.measure(prefix))).to.eql(
          Array(4).fill(column),
        );
        expect(prefixes.map((prefix) => prefix.slice(-4))).to.eql([' ⦿  ', ' ⦿  ', '    ', ' ⦿  ']);
        if (maxRows === 6) expect(prefixes[0]).to.match(/^ url +⦿/);
      }
    }
  });

  it('keeps the ordinary layout until the marker gutter leaves room for URL text', () => {
    const href = 'http://a.test/';
    const input: t.CliFormat.Service.Input = {
      name: 'AB',
      status: { state: 'ready', urls: [{ href }] },
    };
    const marked = { ...input, urlDisplay: { mark: () => true } };
    const render = (input: t.CliFormat.Service.Input, width: number) =>
      Fmt.Service.format(input, { width, urlHyperlinks: true });
    for (const width of [3, 4, 5, 6]) expect(render(marked, width)).to.eql(render(input, width));

    const line = render(marked, 7).split('\n')[1];
    const [prefix] = textBeforeHyperlinks(line);
    const label = TerminalLink.label(line, new URL(href));
    expect(stripAnsi(prefix).slice(-4)).to.eql(' ⦿  ');
    expect(Fmt.Text.Width.measure(label ?? '')).to.eql(2);
    expect(Fmt.Text.Width.measure(line) - Fmt.Text.Width.measure(prefix)).to.eql(2);
  });

  it('moves the fit boundary with the destination marker footprint', () => {
    const labels = ['service', ' url'];
    expect(serviceLayout(labels, 7, 4)).to.eql(serviceLayout(labels, 7));
    expect(serviceLayout(labels, 8, 4)).to.eql({
      labelWidth: 1,
      reserve: 6,
      valueWidth: 2,
      markerLane: true,
    });
  });

  it('uses the active ANSI style for each marker without moving the URL column', () => {
    const previous = c.getColorEnabled();
    const [a, b] = services;
    const urlDisplay = { mark: () => true };
    const inputs: t.CliFormat.Service.Input[] = [
      { ...a, urlDisplay },
      {
        ...b,
        urlDisplay,
        status: { ...b.status!, details: [{ label: 'detail', value: 'text' }] },
        presentation: {
          formatDetail() {
            c.setColorEnabled(false);
            return undefined;
          },
        },
      },
    ];
    try {
      c.setColorEnabled(true);
      const styledMarker = `${c.cyan('⦿')}  `;
      const plainMarker = '⦿  ';
      const output = Fmt.Service.formatList(inputs, { width: 44, urlHyperlinks: true });
      const [first, second] = textBeforeHyperlinks(output);
      expect(first.slice(-styledMarker.length)).to.eql(styledMarker);
      expect(second.slice(-plainMarker.length)).to.eql(plainMarker);
      expect(Fmt.Text.Width.measure(first)).to.eql(Fmt.Text.Width.measure(second));
    } finally {
      c.setColorEnabled(previous);
    }
  });

  it('drops suffix lines of either column without mistaking authored blanks for spacing', () => {
    const inputs: t.CliFormat.Service.Input[] = [
      {
        name: 'A\nname-tail',
        status: {
          state: 'ready',
          details: [{ label: 'long\n\nlabel-tail', value: 'value' }],
        },
      },
      { name: 'B' },
    ];
    const render = (maxRows?: number) => Fmt.Service.formatList(inputs, { width: 40, maxRows });
    const [a, nameTail, field, blank, labelTail, , b] = render().split('\n');
    expect(stripAnsi(blank).trim()).to.eql('');
    expect(stripAnsi(labelTail).trim()).to.eql('label-tail');
    const optional = [nameTail, field, blank, labelTail];
    for (let keep = 0; keep <= optional.length; keep++) {
      expect(render(2 + keep)).to.eql([a, ...optional.slice(0, keep), b].join('\n'));
    }
  });

  it('keeps captured error state ahead of annotation and hidden-service count', () => {
    const a: t.CliFormat.Service.Input = {
      name: 'Alpha',
      annotation: '--mode=dev',
      status: {
        state: 'error',
        error: { name: 'Error', message: 'offline' },
        details: [{ label: 'error', value: 'custom' }],
      },
    };
    const render = (width: number, maxRows: number) =>
      stripAnsi(Fmt.Service.formatList([a, { name: 'B' }], { width, maxRows }));
    expect(render(50, 3)).to.match(/^service +Alpha --mode=dev\n state +error\nservice +B$/);
    expect(render(50, 1)).to.match(/Alpha --mode=dev error \+1 more$/);
    expect(render(21, 1)).to.match(/Alpha error$/);
    expect(render(8, 1)).to.match(/A…!$/);
    expect(render(3, 1)).to.match(/A!$/);
    expect(render(1, 1)).to.eql('!');
    const wideName = { name: '東京', status: { state: 'error' } } as const;
    const tiny = Fmt.Service.format(wideName, { width: 3, maxRows: 1 });
    expect(stripAnsi(tiny)).to.eql('…!'); // One label cell; neither name glyph fits.
    a.status = { state: 'ready', details: [{ label: 'error', value: 'custom' }] };
    expect(render(21, 2)).not.to.match(/error|!/);
    expect(render(15, 1)).not.to.include('+1 more');
  });

  it('compact error title → only the inserted ellipsis is an omission', () => {
    const input: t.CliFormat.Service.Input = { name: 'abcdefghij', status: { state: 'error' } };
    const options = { width: 18, maxRows: 1 };
    const output = Fmt.Service.format(input, options);
    expect(stripAnsi(output)).to.eql('service   abc…hij!');
    expect(output).to.include(Fmt.omission());

    // Make the dim marker observable even when terminal colors are disabled.
    const mark = ({ text, color }: ServiceTextPart) => color === 'dim' && text === '…' ? '·' : text;
    const text: typeof composeServiceText = (parts) => parts.map(mark).join('');
    const deps = { text, terminal: () => false, size: () => ({ width: 18, height: 1 }) };
    const literal = { ...input, name: 'a…cdefghij' };
    expect(formatListWith(deps, [literal], options)).to.eql('service   a…c·hij!');
  });

  it('normalizes explicit row limits without coercion', () => {
    expect(render(2.9)).to.eql(render(2));
    expect(render(Number.MAX_VALUE)).to.eql(render());
    for (const limit of [-1, NaN, Infinity]) expect(render(limit)).to.eql('');
  });
});

function textBeforeHyperlinks(output: string): string[] {
  return output.split('\n')
    .filter((line) => line.includes(TerminalLink.prefix))
    .map((line) => line.split(TerminalLink.prefix, 1)[0]);
}
