import { useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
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
import type { t } from '../common.ts';
import { KeyValue } from '../mod.ts';

const items: t.KeyValue.Item[] = [{ k: 'Name', v: 'Example service', userSelect: 'all' }];

describe('KeyValue.UI: key text selection', () => {
  DomMock.init({ beforeAll, afterAll });

  it('key selection disabled → the rendered key carries the WebKit declaration', () => {
    // DomMock drops vendor properties from its CSSOM; read the emitted markup instead.
    const host = document.createElement('div');
    host.innerHTML = renderToStaticMarkup(<KeyValue.UI items={items} keySelectable={false} />);
    const key = within(host).getByText('Name');
    expect(key.getAttribute('style')).to.include('-webkit-user-select:none');
  });

  for (const kind of ['spaced', 'table'] as const) {
    it(`${kind}: omit key selection after an override → only the key returns to the cascade`, async () => {
      let update!: (value: boolean | undefined) => void;
      function Table() {
        const [policy, setPolicy] = useState<boolean>();
        update = setPolicy;
        return <KeyValue.UI layout={{ kind }} items={items} keySelectable={policy} />;
      }
      using res = await TestReact.render(<Table />);
      const view = within(res.container);
      const key = view.getByText('Name');

      function expectPolicy(expected: string) {
        expect(view.getByText('Name')).to.equal(key);
        expect(key.style.userSelect).to.equal(expected);
        const value = view.getByText('Example service');
        expect(value.ownerDocument.defaultView!.getComputedStyle(value).userSelect).to.equal('all');
      }

      expectPolicy('');
      for (const [next, expected] of [[false, 'none'], [true, 'text'], [undefined, '']] as const) {
        act(() => update(next));
        expectPolicy(expected);
      }
    });
  }
});
