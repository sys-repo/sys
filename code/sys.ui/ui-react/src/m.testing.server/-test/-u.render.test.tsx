import { afterEach, describe, expect, it } from '../../-test.ts';
import { DomMock, TestReact, within } from '../mod.ts';

afterEach(DomMock.unpolyfill);

describe('render', () => {
  it('scopes accessible queries to the requested render container', async () => {
    using first = await TestReact.render(<button aria-label='Save'>A</button>);
    using second = await TestReact.render(<button aria-label='Save'>B</button>);
    const action = { name: 'Save' };
    expect(within(first.container).getByRole('button', action).textContent).to.eql('A');
    expect(within(second.container).getByRole('button', action).textContent).to.eql('B');
  });

  it('lifecycle', async () => {
    const res = await TestReact.render(
      <div>
        <span>Hello</span>
      </div>,
    );
    let count = 0;
    res.dispose$.subscribe(() => count++);

    try {
      expect(res.disposed).to.eql(false);
      expect(res.container.querySelector('span')!.innerText).to.eql('Hello');

      res.dispose();
      expect(res.disposed).to.eql(true);
      expect(count).to.eql(1);

      // NB: should not find.
      expect(res.container.querySelector('span')).to.eql(null);
    } finally {
      res.dispose();
    }
  });
});
