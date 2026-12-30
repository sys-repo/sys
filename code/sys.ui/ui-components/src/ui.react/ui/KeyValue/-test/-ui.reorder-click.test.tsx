import {
  act,
  afterEach,
  beforeEach,
  describe,
  DomMock,
  expect,
  it,
  TestReact,
  within,
} from '../../../-test.ts';
import { KeyValue } from '../mod.ts';
import { target } from './u.fixture.cursor.ts';
import { dragFrame, pointer } from './u.fixture.reorder.ts';

describe('KeyValue.UI: reorder and row clicks', () => {
  DomMock.init({ beforeEach, afterEach });

  it('drag back to the start → no switch toggle or cursor change', async () => {
    const events: string[] = [];
    using view = await TestReact.render(
      <KeyValue.Switches.UI
        items={[{ id: 'alpha' }, { id: 'bravo' }]}
        cursor={{ model: { current: target('alpha') }, onChange: () => events.push('cursor') }}
        onToggle={(e) => events.push(e.item.id)}
        reorder={{ onStart: () => events.push('drag'), onChange() {} }}
      />,
    );
    const label = within(view.container).getByText('bravo');
    dragBack(label);
    pointer('pointerup', label);
    // DomMock doesn't generate the browser click between release and Motion's end frame.
    pointer('click', label, { detail: 1 });
    dragFrame();
    expect(events).to.eql(['drag']);

    // The same label must still be able to issue both requests.
    pointer('pointerdown', label);
    pointer('pointerup', label);
    pointer('click', label, { detail: 1 });
    expect(events).to.have.members(['drag', 'bravo', 'cursor']);
  });

  it('drag without a click → non-pointer activation and the next press still work', async () => {
    const events: string[] = [];
    const k = <span onClick={(e) => events.push(`click:${e.detail}`)}>Drag</span>;
    const reorder = { onStart: () => events.push('drag'), onChange() {} };
    using view = await TestReact.render(<KeyValue.UI items={[{ id: 'a', k }]} reorder={reorder} />);
    const label = within(view.container).getByText('Drag');
    dragBack(label);
    pointer('pointerup', label);
    dragFrame();
    act(() => DomMock.Mouse.click(label, { detail: 0 }));
    pointer('pointerdown', label);
    pointer('pointerup', label);
    pointer('click', label, { detail: 1 });
    expect(events).to.eql(['drag', 'click:0', 'click:1']);
  });

  it('chorded release → only the drag’s click is consumed before pointerup', async () => {
    const clicks: string[] = [];
    const k = <span onClick={() => clicks.push('row')}>Drag</span>;
    const inner = <span onClick={() => clicks.push('inner')}>Inner</span>;
    const v = <KeyValue.UI items={[{ k: inner }]} />;
    using view = await TestReact.render(
      <KeyValue.UI items={[{ id: 'a', k, v }]} reorder={{ onChange() {} }} />,
    );
    const ui = within(view.container);
    const label = ui.getByText('Drag');
    dragBack(label);
    pointer('click', label, { detail: 1, pointerId: 2 });
    // MouseEvent-only clicks still distinguish a nested table from the dragged row.
    act(() => DomMock.Mouse.click(ui.getByText('Inner'), { detail: 1 }));
    act(() => DomMock.Mouse.click(label, { detail: 1, buttons: 4 }));
    pointer('pointerup', label, { button: 1 });
    dragFrame();
    expect(clicks).to.eql(['row', 'inner']);
  });
});

function dragBack(label: HTMLElement) {
  pointer('pointerdown', label);
  pointer('pointermove', label, { clientY: 6 });
  dragFrame();
  pointer('pointermove', label, { clientY: 0 });
  dragFrame();
}
