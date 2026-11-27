import { within } from '@testing-library/react';
import { KeyValue } from '@sys/ui-components/react/key-value';
import { afterAll, beforeAll, describe, DomMock, expect, it, TestReact } from '../../../-test.ts';

describe('KeyValue.EmptyValue', () => {
  DomMock.init({ beforeAll, afterAll });

  for (const theme of ['Light', 'Dark'] as const) {
    it(`${theme} → an explicitly absent value renders a muted em dash`, async () => {
      using res = await TestReact.render(
        <KeyValue.UI theme={theme} items={[{ k: 'Missing', v: <KeyValue.EmptyValue /> }]} />,
      );
      const dash = within(res.container).getByText('—');
      expect(window.getComputedStyle(dash).opacity).to.eql('0.5');
    });
  }
});
