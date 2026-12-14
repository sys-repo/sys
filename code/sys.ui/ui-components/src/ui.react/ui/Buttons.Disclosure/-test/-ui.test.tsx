import { Buttons } from '@sys/ui-components/react/buttons';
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

describe('Buttons.Disclosure', () => {
  DomMock.init({ beforeAll, afterAll });

  it('activation → requests the opposite state without changing the supplied state', async () => {
    for (const expanded of [false, true]) {
      const requests: boolean[] = [];
      using view = await TestReact.render(
        <Buttons.Disclosure
          aria-label='Disclosure'
          tooltip='Toggle visibility'
          expanded={expanded}
          onToggle={(e) => requests.push(e.next)}
        />,
      );
      const ui = within(view.container);
      const button = () => ui.getByRole('button', { name: 'Disclosure' });
      expect(button().title).to.eql('Toggle visibility');
      await act(() => button().click());
      expect(requests).to.eql([!expanded]);
      expect(button().getAttribute('aria-expanded')).to.eql(String(expanded));
    }
  });
});
