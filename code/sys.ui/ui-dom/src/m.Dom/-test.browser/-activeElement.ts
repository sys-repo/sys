import { Env } from '@sys/fs';
import { Browser, describe, expect, Fs, it, Testing } from '@sys/testing/server';

describe('Dom.activeElement in Chrome', () => {
  it('resolves focus in an adopted shadow tree and on a form with named controls', async () => {
    const env = await Env.load({ search: 'none' });
    const root = env.get('TMPDIR');
    const executablePath = await Browser.Executable.admit(env.get('DOM_TEST_CHROME'), {
      writableRoots: [root],
    });
    const page = await Fs.readText(Fs.join(root, 'page.js'));
    if (!page.data) throw new Error('Missing DOM browser bundle.', { cause: page.error });

    let passes = 0;
    const server = Testing.Http.server((req) => {
      const { pathname } = new URL(req.url);
      if (req.method === 'GET' && pathname === '/') {
        return new Response(
          '<!doctype html><link rel="icon" href="data:,"><script type="module" src="/page.js"></script>',
          { headers: { 'content-type': 'text/html; charset=utf-8' } },
        );
      }
      if (req.method === 'GET' && pathname === '/page.js') {
        return new Response(page.data, { headers: { 'content-type': 'text/javascript' } });
      }
      if (req.method === 'POST' && pathname === '/passed' && req.headers.get('origin') === origin) {
        passes++;
        return new Response(null, { status: 204 });
      }
      return new Response(null, { status: 404 });
    });
    const origin = server.url.toURL().origin;
    try {
      const browser = await Browser.load(origin, { executablePath });
      expect(browser.errors, browser.stderr).to.eql([]);
      expect(browser.ok).to.equal(true);
      expect(passes, 'expected one completed browser proof').to.equal(1);
    } finally {
      await server.dispose();
    }
  });
});
