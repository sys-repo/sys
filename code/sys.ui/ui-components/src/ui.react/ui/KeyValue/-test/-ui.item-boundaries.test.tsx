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
import { DataAttr } from '../common.ts';
import { KeyValue } from '../mod.ts';
import { firstChild } from './u.fixture.cursor.ts';

const projected = `[${DataAttr.projection}="direct-child"]`;
const layout = { kind: 'table' } as const;
const reorder = { onChange() {} };
const row = (id: string): t.KeyValue.Item.Row => ({ id, k: id });
const group: t.KeyValue.Item.Group = {
  id: 'group',
  kind: 'group',
  items: [row('child-a'), row('child-b')],
};
const items: t.KeyValue.Item[] = [
  row('alpha'),
  { id: 'title', kind: 'title', v: 'Title' },
  { id: 'hr', kind: 'hr' },
  { id: 'spacer', kind: 'spacer', size: 8 },
  group,
  row('bravo'),
];

describe('KeyValue.UI: item boundaries', () => {
  DomMock.init({ beforeEach, afterEach });

  for (const mode of ['static', 'reorder'] as const) {
    it(`${mode}: one shell per sibling; group children stay inside their group`, async () => {
      using res = await TestReact.render(
        <KeyValue.UI
          items={items}
          layout={layout}
          reorder={mode === 'reorder' ? reorder : undefined}
        />,
      );
      const root = firstChild(res.container);
      expect(root.children.length).to.eql(items.length);
      const nested = root.children[items.indexOf(group)];
      expect(Array.from(nested.children, (el) => el.textContent)).to.eql([
        'child-a',
        'child-b',
      ]);
    });
  }

  it('projection → mark each direct shell, never a nested child', async () => {
    using res = await TestReact.render(<KeyValue.UI items={items} layout={layout} animation />);
    const root = firstChild(res.container);
    expect(root.children.length).to.eql(items.length);
    expect(Array.from(root.querySelectorAll(projected))).to.eql(Array.from(root.children));
  });

  it('unstable root identity → render both rows without projection or a reorder requirement', async () => {
    const invalid = [row('alpha'), { k: 'bravo' }];
    for (const drag of [undefined, reorder]) {
      using res = await TestReact.render(
        <KeyValue.UI items={invalid} layout={layout} animation reorder={drag} />,
      );
      const root = firstChild(res.container);
      expect(Array.from(root.children, (el) => el.textContent)).to.eql(['alpha', 'bravo']);
      expect(root.querySelector(projected)).to.eql(null);
    }
  });

  it('reorder owns motion → no projection markers', async () => {
    using res = await TestReact.render(
      <KeyValue.UI items={items} layout={layout} animation reorder={reorder} />,
    );
    const root = firstChild(res.container);
    expect(root.children.length).to.eql(items.length);
    expect(root.querySelector(projected)).to.eql(null);
  });

  it('a second move → restart from the visible position, then stop when disabled', async () => {
    const rows = [row('a'), row('b')];
    let redraw!: (animation: boolean) => void;
    function Probe() {
      const [props, setProps] = React.useState({ animation: true });
      redraw = (animation) => setProps({ animation });
      return <KeyValue.UI items={rows} {...props} />;
    }
    using res = await TestReact.render(<Probe />);
    const root = firstChild(res.container);
    const a = firstChild(root);
    const { DOMRect } = a.ownerDocument.defaultView!;
    const moves: (PropertyIndexedKeyframes | 'cancel')[] = [];
    let offset = 0;
    // Two 20px rows. Only A has simulated geometry; its animation can be interrupted.
    a.getBoundingClientRect = () => new DOMRect(0, (root.firstChild === a ? 0 : 20) + offset);
    Object.assign(a, {
      animate(frames: PropertyIndexedKeyframes) {
        moves.push(frames);
        return {
          cancel() {
            offset = 0;
            moves.push('cancel');
          },
        };
      },
    });

    rows.reverse();
    act(() => redraw(true));
    expect(moves).to.eql([{ translate: ['0 -20px', 'none'] }]);
    offset = -8;
    act(() => redraw(true));
    expect(moves).to.have.length(1);
    rows.reverse();
    act(() => redraw(true));
    expect(moves.slice(1)).to.eql(['cancel', { translate: ['0 12px', 'none'] }]);
    act(() => redraw(false));
    expect(moves.at(-1)).to.eql('cancel');
  });

  it('insert, reorder, remove → projected shells follow the current items', async () => {
    const a = row('a'), b = row('b'), c = row('c');
    let setItems: React.Dispatch<React.SetStateAction<t.KeyValue.Item[]>>;
    function Probe() {
      const [items, set] = React.useState<t.KeyValue.Item[]>([a, b]);
      setItems = set;
      return <KeyValue.UI items={items} layout={layout} animation />;
    }
    using res = await TestReact.render(<Probe />);
    const root = firstChild(res.container);
    const order = () =>
      Array.from(root.querySelectorAll(`:scope > ${projected}`), (el) => el.textContent);
    expect(order()).to.eql(['a', 'b']);
    act(() => setItems([c, a, b]));
    expect(order()).to.eql(['c', 'a', 'b']);
    act(() => setItems([b, c, a]));
    expect(order()).to.eql(['b', 'c', 'a']);
    act(() => setItems([b, a]));
    expect(order()).to.eql(['b', 'a']);
    expect(root.children.length).to.eql(2);
  });
});
