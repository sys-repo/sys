import React from 'react';
import {
  act,
  afterEach,
  beforeEach,
  describe,
  DomMock,
  expect,
  it,
  type t,
  TestReact,
} from '../../../-test.ts';
import { CssVar, DataAttr, Is, Style } from '../common.ts';
import { KeyValue } from '../mod.ts';
import { toDividerScope } from '../ui.item/u.dividers.ts';
import { firstChild, selectElement } from './u.fixture.cursor.ts';

describe('KeyValue.UI: row dividers', () => {
  DomMock.init({ beforeEach, afterEach });
  const upper: t.KeyValue.Item.Row = { id: 'one', k: 'One', x: [7, 11] };
  const lower: t.KeyValue.Item.Row = { id: 'two', k: 'Two', x: [7, 11] };

  function styleOf(el: Element | undefined, name: string) {
    if (Is.nil(el)) throw new Error(`${name}: missing item shell`);
    const rule = Style.Dom.stylesheet().rules.items.find((e) => e.selector === `.${el.className}`);
    if (Is.nil(rule)) throw new Error(`${name}: missing style rule for ${el.className}`);
    return rule.style;
  }

  it('lone row between section items → split only the gutters that touch it', async () => {
    const items: t.KeyValue.Item[] = [
      { kind: 'title', v: 'Title' },
      { kind: 'spacer', size: 8 },
      upper,
      { kind: 'hr' },
    ];
    using res = await TestReact.render(<KeyValue.UI items={items} />);
    const root = firstChild(res.container);
    const [, spacer, row, hr] = Array.from(root.children);
    const name = 'lone row';
    expect(styleOf(root, name).rowGap).to.eql('0px');
    expect(styleOf(row, name).paddingBlock).to.eql('2px');
    expect([spacer, row, hr].map((el) => styleOf(el, name).marginTop)).to.eql([4, 2, 2]);
  });

  it('add one divider → reserve its pixel on the painting edge only', async () => {
    const items: t.KeyValue.Item[] = [upper, lower, { kind: 'hr' }, { k: 'Three' }];
    const layout = { kind: 'table' } as const;
    using plain = await TestReact.render(<KeyValue.UI {...{ items, layout }} />);
    const marked = [{ ...upper, divider: 'bottom' as const }, ...items.slice(1)];
    using ruled = await TestReact.render(<KeyValue.UI items={marked} layout={layout} />);

    const cases = [['plain', plain.container], ['ruled', ruled.container]] as const;
    for (const [name, container] of cases) {
      const root = firstChild(container);
      const [one, two, hr, tail] = Array.from(root.children);
      const insets = [one, two, tail].map((el) => styleOf(el, name).paddingBlock);
      expect(insets, `${name}: first, last before hr, and isolated rows`).to.eql([
        name === 'ruled' ? '2px 3px' : '2px',
        '2px',
        '2px',
      ]);
      expect(styleOf(root, name).rowGap).to.eql('0px');
      expect(styleOf(two, name).marginTop ?? 0).to.eql(0);
      expect([styleOf(hr, name).marginTop, styleOf(tail, name).marginTop]).to.eql([2, 2]);
    }
  });

  it('spread caller style → leave the KeyValue and Switches grids unchanged', async () => {
    const layout: t.KeyValue.Layout = { kind: 'table', rowGap: 9, columnGap: 17 };
    const extra = { style: { display: 'block', gap: '23px 41px', width: 10 } };
    const items = [upper, lower];
    const switches = [{ id: 'one' }, { id: 'two' }];
    using plain = await TestReact.render(<KeyValue.UI {...{ items, layout }} />);
    using spread = await TestReact.render(<KeyValue.UI {...{ items, layout }} {...extra} />);
    using plainSwitches = await TestReact.render(
      <KeyValue.Switches.UI items={switches} layout={layout} />,
    );
    using spreadSwitches = await TestReact.render(
      <KeyValue.Switches.UI items={switches} layout={layout} {...extra} />,
    );
    const switchGrid = (container: HTMLElement) => firstChild(firstChild(container));
    const grids = [
      [firstChild(plain.container), firstChild(spread.container)],
      [switchGrid(plainSwitches.container), switchGrid(spreadSwitches.container)],
    ] as const;
    for (const [reference, actual] of grids) {
      expect(styleOf(actual, 'spread grid')).to.eql(styleOf(reference, 'reference grid'));
      expect(actual.getAttribute('style')).to.eql(reference.getAttribute('style'));
    }
  });

  it('odd layout gap → split one gutter, preserve columns, and keep the same seam on owner swap', async () => {
    const layout = { kind: 'table', rowGap: 9, columnGap: 17 } as const;
    for (const edge of ['top', 'bottom'] as const) {
      const rows = edge === 'top'
        ? [upper, { ...lower, divider: edge }]
        : [{ ...upper, divider: edge }, lower];
      const items: t.KeyValue.Item[] = [...rows, { kind: 'hr' }, { k: 'Three' }];
      using res = await TestReact.render(<KeyValue.UI {...{ items, layout }} />);
      const root = firstChild(res.container);
      const grid = styleOf(root, edge);
      const [one, two, hr, tail] = Array.from(root.children) as HTMLElement[];
      expect([grid.rowGap, grid.columnGap]).to.eql(['0px', '17px']);
      expect([one, two, tail].map((el) => styleOf(el, edge).paddingBlock)).to.eql([
        '4.5px 5.5px',
        '4.5px',
        '4.5px',
      ]);
      expect([hr, tail].map((el) => styleOf(el, edge).marginTop)).to.eql([4.5, 4.5]);
      expect(one.style.backgroundPosition).to.eql('left 7px bottom 0px');
      expect(two.style.backgroundImage).to.eql('');
    }
  });

  it('zero layout gap → only the stroke costs space', async () => {
    const items: t.KeyValue.Item[] = [upper, { ...lower, divider: 'top' }, { kind: 'hr' }];
    using res = await TestReact.render(
      <KeyValue.UI items={items} layout={{ kind: 'spaced', rowGap: 0 }} />,
    );
    const root = firstChild(res.container);
    const [one, two, hr] = Array.from(root.children, (el) => styleOf(el, 'item'));
    expect(styleOf(root, 'root').rowGap).to.eql('0px');
    expect(one.paddingBlock).to.eql('0px 1px');
    expect(two.paddingBlock).to.eql(undefined);
    expect(hr.marginTop ?? 0).to.eql(0);
  });

  it('outer top and shared bottom → reserve each edge once, even with transparent ink', async () => {
    const items: t.KeyValue.Item[] = [
      { ...upper, divider: { edge: 'top', opacity: 0 } },
      { ...lower, divider: 'top' },
    ];
    using res = await TestReact.render(<KeyValue.UI items={items} />);
    const [one, two] = Array.from(firstChild(res.container).children);
    expect(styleOf(one, 'two edges').paddingBlock).to.eql('3px 3px');
    expect(styleOf(two, 'declares shared top').paddingBlock).to.eql('2px');
  });

  it('nested scopes use the same layout budget, with native gaps only between non-rows', async () => {
    const items: t.KeyValue.Item[] = [
      upper,
      lower,
      { id: 'group', kind: 'group', items: [upper, { ...lower, divider: 'top' }, { kind: 'hr' }] },
      { id: 'section', kind: 'group', items: [{ kind: 'title', v: 'Title' }, { kind: 'hr' }] },
    ];
    using res = await TestReact.render(
      <KeyValue.UI items={items} layout={{ kind: 'spaced', rowGap: 9 }} />,
    );
    const [one, , group, section] = Array.from(firstChild(res.container).children);
    const [nestedOne, nestedTwo, hr] = Array.from(group.children);
    const name = 'nested scope';
    expect(styleOf(one, name).paddingBlock).to.eql('4.5px');
    expect(styleOf(group, name).marginTop).to.eql(4.5);
    expect(styleOf(group, name).rowGap).to.eql('0px');
    expect(styleOf(nestedOne, name).paddingBlock).to.eql('4.5px 5.5px');
    expect(styleOf(nestedTwo, name).paddingBlock).to.eql('4.5px');
    expect(styleOf(hr, name).marginTop).to.eql(4.5);
    expect(styleOf(section, 'section-only group').rowGap).to.eql('9px');
  });

  it('title followed by a row with an invalid dash → solid top rule on the row only', () => {
    const items: t.KeyValue.Item[] = [
      { kind: 'title', v: 'Title' },
      { ...lower, divider: { edge: 'top', dash: [3, 0] } },
    ];
    const scope = toDividerScope(items, 4);
    expect(scope?.slots[0].ink).to.eql(undefined);
    expect(scope?.slots[1].ink?.top?.x).to.eql([7, 11]);
    expect(scope?.slots[1].ink?.top?.dash).to.eql(undefined);
  });

  it('swap the declaring row → same inset rule over cursor arrival', async () => {
    const dash = { dash: [3, 2], opacity: 0.2 } as const;
    const bottom: t.KeyValue.Item[] = [{ ...upper, divider: { edge: 'bottom', ...dash } }, lower];
    const top: t.KeyValue.Item[] = [upper, { ...lower, divider: { edge: 'top', ...dash } }];
    const cursor: t.KeyValue.Cursor.Props = { model: { current: KeyValue.Cursor.target(['one']) } };
    const dividerImage = 'repeating-linear-gradient(';
    const arrivalImage = `linear-gradient(var(${CssVar.arrivalTint}`;

    function readPaint(container: HTMLElement) {
      const root = firstChild(container);
      const one = selectElement(root, `:scope > [${DataAttr.cursorPath}="/one"]`);
      const two = selectElement(root, `:scope > [${DataAttr.cursorPath}="/two"]`);
      const { backgroundImage: image, backgroundPosition: position, backgroundSize: size } =
        one.style;
      expect(two.style.backgroundImage, 'no second dashed rule on the lower row').not.to.include(
        dividerImage,
      );
      return { image, position, size };
    }

    let redraw: (() => void) | undefined;
    const Probe = () => {
      const [, refresh] = React.useReducer((n: number) => n + 1, 0);
      redraw = refresh;
      return <KeyValue.UI items={bottom} cursor={cursor} />;
    };
    using res = await TestReact.render(<Probe />);
    const reference = readPaint(res.container);
    expect(reference.image.startsWith(dividerImage), 'ink above arrival').to.eql(true);
    expect(reference.image).to.include(arrivalImage);
    expect(reference.position).to.match(/^left 7px bottom 0px,/);
    expect(reference.size).to.match(/100% - 18px\)+ 1px,/);

    act(() => redraw?.());
    expect(readPaint(res.container), 'redraw removes only the arrival layer').to.eql({
      image: reference.image.split(`, ${arrivalImage}`)[0],
      position: reference.position.replace(/, 0% 0%$/, ''),
      size: reference.size.replace(/, auto$/, ''),
    });

    async function paintTop(mode: Pick<t.KeyValue.Props, 'animation' | 'reorder'> = {}) {
      using res = await TestReact.render(<KeyValue.UI {...mode} items={top} cursor={cursor} />);
      return readPaint(res.container);
    }
    expect(await paintTop(), 'same edge in static mode').to.eql(reference);
    const projection = await paintTop({ animation: true });
    const reorder = await paintTop({ reorder: { onChange: () => undefined } });
    expect(projection, 'projection forwards the shared rule').to.eql(reference);
    expect(reorder, 'reorder forwards the shared rule').to.eql(reference);
  });
});
