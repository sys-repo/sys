import {
  act,
  afterAll,
  beforeAll,
  describe,
  DomMock,
  expect,
  it,
  TestReact,
  within,
} from '../../../-test.ts';
import { SAMPLE } from '../-spec/-u.sample.items.tsx';
import { createDebugSignals } from '../-spec/-SPEC.Debug.tsx';
import { SamplePicker } from '../-spec/-ui.Sample.Picker.tsx';
import { KeyValue } from '../mod.ts';

describe('KeyValue spec UI: action buttons', () => {
  DomMock.init({ beforeAll, afterAll });

  it('comprehensive → ends with a divider and Save action', async () => {
    const items = SAMPLE.items('comprehensive')!;
    expect(items.at(-2)?.kind).to.eql('hr');
    using res = await TestReact.render(<KeyValue.UI items={items.slice(-2)} />);
    expect(res.container.textContent).to.eql('actionSave');
    expect(within(res.container).getByRole('button', { name: 'Save' }).tabIndex).to.eql(0);
  });

  it('sample selector → adjacent enabled actions and an explicitly disabled action', async () => {
    const debug = createDebugSignals();
    debug.props.sample.value = 'comprehensive';
    using picker = await TestReact.render(<SamplePicker debug={debug} />);
    const button = within(picker.container).getByRole('button', { name: 'Action buttons' });
    expect(button.getAttribute('aria-pressed')).to.eql('false');
    act(() => button.click());
    expect(debug.props.sample.value).to.eql('action-buttons');

    using res = await TestReact.render(<KeyValue.UI items={debug.props.items.value} />);
    const actions = within(res.container).getAllByRole('button');
    expect(actions.map((el) => [el.textContent, el.tabIndex])).to.eql([
      ['Save', 0],
      ['Save a Copy', 0],
      ['Delete', -1],
      ['Cancel', 0],
      ['Save', 0],
    ]);
    expect(actions[2].getAttribute('aria-disabled')).to.eql('true');
  });

  for (const kind of ['spaced', 'table'] as const) {
    it(`${kind}: action sample → divider and an unlabeled Cancel/Save pair`, async () => {
      const items = SAMPLE.items('action-buttons')!;
      expect(items.at(-2)?.kind).to.eql('hr');
      expect(items.at(-1)).to.include({ k: '' });
      using res = await TestReact.render(<KeyValue.UI items={items.slice(-2)} layout={{ kind }} />);
      expect(res.container.textContent).to.eql('CancelSave');
      const [cancel, save] = within(res.container).getAllByRole('button');
      const group = cancel.parentElement!;
      expect(save.parentElement).to.equal(group);
      const style = group.ownerDocument.defaultView!.getComputedStyle(group);
      expect(style.display).to.eql('inline-flex');
      expect(style.gap).to.eql('8px');
    });
  }
});
