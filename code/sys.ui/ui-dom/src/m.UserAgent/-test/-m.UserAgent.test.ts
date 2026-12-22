import { describe, expect, it } from '../../-test.ts';
import { UserAgent } from '../mod.ts';
import { parseUserAgent } from '../u.parse.ts';

describe('UserAgent', () => {
  it('API', async () => {
    const m = await import('@sys/ui-dom/user-agent');
    expect(m.UserAgent).to.equal(UserAgent);
  });

  it('navigator.userAgent ← "Deno"', () => {
    const ua = `Deno/${Deno.version.deno}`;
    expect(navigator.userAgent).to.eql(ua);
  });

  describe('current (cache)', () => {
    it('UserAgent.current (lazy evaluation → cached)', () => {
      const res = UserAgent.current;
      expect(res).to.not.equal(parseUserAgent(navigator.userAgent));
      expect(res).to.equal(UserAgent.current); // NB: same instance, lazily parsed.
    });
  });
});
