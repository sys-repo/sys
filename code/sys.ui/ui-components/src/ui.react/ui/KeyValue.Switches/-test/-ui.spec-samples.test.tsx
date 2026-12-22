import {
  act,
  afterEach,
  beforeEach,
  describe,
  DomMock,
  expect,
  it,
  storageFixture,
  TestReact,
  within,
} from '../../../-test.ts';
import { createDebugSignals, Debug } from '../-spec/-SPEC.Debug.tsx';
import { STORAGE_KEY } from '../common.ts';

describe('KeyValue.Switches specimen', () => {
  DomMock.init({ beforeEach, afterEach });

  it('Mixed → Basic clears the previous sample’s current row', async () => {
    using storage = storageFixture();
    storage.seed(STORAGE_KEY.DEV, { sample: 'mixed' });
    const debug = createDebugSignals();
    const { items, cursor } = debug.props;
    expect(items.value[0].id).to.equal('custom');
    cursor.model.value = { current: { path: ['custom'] } };
    using view = await TestReact.render(<Debug debug={debug} />);
    const basic = within(view.container).getByRole('button', { name: 'sample: basic' });
    await act(async () => {
      basic.click();
      await Promise.resolve();
    });
    expect(items.value[0].id).to.equal('alpha');
    expect(cursor.model.value.current).to.be.undefined;
  });
});
