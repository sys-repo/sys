import { describe, expect, it } from '../../-test.ts';
import { LocalStorage } from '../mod.ts';

describe('LocalStorage', () => {
  it('API', async () => {
    const m = await import('@sys/ui-dom/local-storage');
    expect(m.LocalStorage).to.equal(LocalStorage);
  });
});
