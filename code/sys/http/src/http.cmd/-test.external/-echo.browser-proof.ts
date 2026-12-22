import { HttpCmd } from '@sys/http/cmd';
import { Browser, describe, expect, it } from '@sys/testing/server';
import { Echo, type Name, type Payload, Receipt, type Result } from './u.fixture.ts';

describe('HttpCmd in Chrome', () => {
  it('delivers one command and returns a correlated echo', async () => {
    if (Deno.args.length !== 1) throw new Error('Expected one admitted Chrome executable path.');
    const executablePath = Deno.args[0];
    const chrome = await Deno.permissions.query({ name: 'run', command: executablePath });
    const deno = await Deno.permissions.query({ name: 'run', command: Deno.execPath() });
    expect(chrome.state).to.eql('granted');
    expect(deno.state).not.to.eql('granted');
    const requests: Array<{
      method: string;
      origin: string | null;
      referer: boolean;
      cookie: boolean;
      authorization: boolean;
    }> = [];
    const invocations: string[] = [];
    const receipt = crypto.randomUUID();
    let observations = 0;

    const browser = await Browser.Proof.load({ executablePath, waitAfterLoad: 2_000, handle });
    if (!browser.ok) throw new Error(`Browser echo page failed:\n${browser.errors.join('\n')}`);
    const origin = browser.url;
    expect(requests).to.eql([{
      method: 'POST',
      origin,
      referer: false,
      cookie: false,
      authorization: false,
    }]);
    expect(invocations).to.eql([Echo.text]);
    expect(observations).to.eql(1);
    console.info(
      `One command POST, Origin: ${origin}, no Referer, Cookie, or Authorization; one handler and one browser-verified correlated echo.`,
    );

    function handle(req: Request, origin: string) {
      const { pathname } = new URL(req.url);
      const { method, headers } = req;
      if (pathname === Echo.path) {
        requests.push({
          method,
          origin: headers.get('origin'),
          referer: headers.has('referer'),
          cookie: headers.has('cookie'),
          authorization: headers.has('authorization'),
        });
        if (headers.get('origin') !== origin) return new Response(null, { status: 403 });
        return HttpCmd.handle<Name, Payload, Result>(req, {
          path: Echo.path,
          policy: Echo.policy,
          cmd: {
            ns: Echo.ns,
            handlers: {
              [Echo.name]: ({ text }) => {
                invocations.push(text);
                return { text, receipt };
              },
            },
          },
        });
      }

      if (pathname === Receipt.path && method === 'POST') {
        if (headers.get('origin') !== origin || headers.get(Receipt.header) !== receipt) {
          return new Response(null, { status: 403 });
        }
        observations++;
        return new Response(null, { status: 204 });
      }

      return new Response(null, { status: 404 });
    }
  });
});
