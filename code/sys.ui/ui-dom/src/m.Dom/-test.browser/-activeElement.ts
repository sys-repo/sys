import { Browser, describe, expect, it } from '@sys/testing/server';

describe('Dom.activeElement in Chrome', () => {
  it('resolves focus in an adopted shadow tree and on a form with named controls', async () => {
    const args = Deno.args;
    if (args.length !== 1) throw new Error('Expected one admitted Chrome executable path.');
    let passes = 0;
    const browser = await Browser.Proof.load({
      executablePath: args[0],
      handle(req, origin) {
        const { pathname } = new URL(req.url);
        const sameOrigin = req.headers.get('origin') === origin;
        if (req.method === 'POST' && pathname === '/passed' && sameOrigin) {
          passes++;
          return new Response(null, { status: 204 });
        }
        return new Response(null, { status: 404 });
      },
    });
    expect(browser.errors, browser.stderr).to.eql([]);
    expect(browser.ok).to.equal(true);
    expect(passes, 'expected one completed browser proof').to.equal(1);
  });
});
