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
import {
  controlledCursor,
  currentSelector,
  cursorRoot,
  entryChange,
  firstBoundary,
  navigationChange,
  row,
  target,
} from './u.fixture.cursor.ts';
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

  it('Option-click focuses the root → ArrowDown moves the boundary → Escape clears it', async () => {
    const { Table, changes } = controlledCursor({ items });
    using res = await TestReact.render(<Table />);
    const root = cursorRoot(res.container);
    act(() => DomMock.Mouse.click(firstBoundary(root), { altKey: true }));
    expect(document.activeElement).to.equal(root);
    expect(entryChange(changes[0]).next.current).to.eql(target('alpha'));
    expect(currentPaths(root)).to.eql(['/alpha']);
    expect(keydown(root, 'ArrowDown').defaultPrevented).to.be.true;
    expect(navigationChange(changes[1]).next.current).to.eql(target('bravo'));
    expect(currentPaths(root)).to.eql(['/bravo']);
    keydown(root, 'Escape');
    expect(currentPaths(root)).to.eql([]);
  });
});

function currentPaths(container: HTMLElement) {
  return Array.from(
    container.querySelectorAll(currentSelector),
    (el) => el.getAttribute(DataAttr.cursorPath),
  );
}
