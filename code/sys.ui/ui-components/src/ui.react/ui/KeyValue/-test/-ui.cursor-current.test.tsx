import React from 'react';
import {
  act,
  afterEach,
  beforeEach,
  describe,
  DomMock,
  expect,
  it,
  Schedule,
  type t,
  TestReact,
} from '../../../-test.ts';
import { DataAttr } from '../common.ts';
import { KeyValue } from '../mod.ts';
import { currentSelector, cursorRoot, firstBoundary, row, target } from './u.fixture.cursor.ts';
import { keydown } from './u.fixture.keyboard.ts';

const items = [row('alpha'), row('bravo'), row('charlie')];

describe('KeyValue.UI: current cursor boundary', () => {
  DomMock.init({ beforeEach, afterEach });

  for (const mode of ['static', 'reorder'] as const) {
    it(`${mode}: controlled target → only that row carries the current path`, async () => {
      const reorder = mode === 'reorder' ? { onChange() {} } : undefined;
      const cursor = { model: { current: target('bravo') } };
      using res = await TestReact.render(
        <KeyValue.UI items={items} cursor={cursor} reorder={reorder} />,
      );
      expect(currentPaths(res.container)).to.eql(['/bravo']);
    });
  }

  it('nested target → current path includes the parent group', async () => {
    const grouped: t.KeyValue.Item[] = [{ id: 'group', kind: 'group', items: [row('child')] }];
    const cursor = { model: { current: target('group', 'child') } };
    using res = await TestReact.render(<KeyValue.UI items={grouped} cursor={cursor} />);
    expect(currentPaths(res.container)).to.eql(['/group/child']);
  });

  it('enter → navigate → clear the controlled boundary', async () => {
    function Probe() {
      const [model, setModel] = React.useState<t.KeyValue.Cursor.Model>({});
      return <KeyValue.UI items={items} cursor={{ model, onChange: (e) => setModel(e.next) }} />;
    }
    using res = await TestReact.render(<Probe />);
    const root = cursorRoot(res.container);
    act(() => DomMock.Mouse.click(firstBoundary(root), { altKey: true }));
    await Schedule.micro();
    expect(currentPaths(root)).to.eql(['/alpha']);
    keydown(root, 'ArrowDown');
    await Schedule.micro();
    expect(currentPaths(root)).to.eql(['/bravo']);
    keydown(root, 'Escape');
    await Schedule.micro();
    expect(currentPaths(root)).to.eql([]);
  });
});

function currentPaths(container: HTMLElement) {
  return Array.from(
    container.querySelectorAll(currentSelector),
    (el) => el.getAttribute(DataAttr.cursorPath),
  );
}
