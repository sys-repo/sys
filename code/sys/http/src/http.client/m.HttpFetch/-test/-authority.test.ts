import { describe, expect, it, Schedule, type t, Testing, WebFixture } from '../../../-test.ts';
import { Fetch } from '../mod.ts';
import { assertFailure, fetchOptions, type HeaderEntries } from './u.fixture.ts';

const ORIGIN = 'https://example.test';
const SENTINEL = {
  apiKey: 'api-key-SECRET',
  bearerCaller: 'Bearer CALLER-SECRET',
  bearerDefault: 'Bearer DEFAULT-SECRET',
  cookie: 'session=COOKIE-SECRET',
  fragment: 'fragment-SECRET',
  password: 'password-SECRET',
  query: 'query-SECRET',
  username: 'username-SECRET',
} as const;

describe('Http.Fetch: request authority', () => {
  it('snapshots canonical default headers with one callback evaluation', () => {
    let tokenReads = 0;
    let tokenCalls = 0;
    let headerReads = 0;
    let headerCalls = 0;
    const headers = Fetch.defaultHeaders({
      get accessToken() {
        tokenReads++;
        return () => {
          tokenCalls++;
          return '  Bearer   canonical-token  ';
        };
      },
      get headers() {
        headerReads++;
        return (e: t.HttpFetch.Mutate.Headers.Args) => {
          headerCalls++;
          expect(e.get('AUTHORIZATION')).to.eql('Bearer canonical-token');
          e.set('X-Canonical', '  safe  ');
          e.set('X-Removed', '  ');
        };
      },
    });

    expect(tokenReads).to.eql(1);
    expect(tokenCalls).to.eql(1);
    expect(headerReads).to.eql(1);
    expect(headerCalls).to.eql(1);
    expect(headers.get('authorization')).to.eql('Bearer canonical-token');
    expect(headers.get('x-canonical')).to.eql('safe');
    expect(headers.has('x-removed')).to.eql(false);
  });

  it('rejects and drains asynchronous default-header callbacks', async () => {
    const accessToken = (() => Promise.resolve('private-token')) as unknown as NonNullable<
      t.HttpFetch.DefaultHeaders.Options['accessToken']
    >;
    let rejectionDrained = false;
    const rejectedThenable = {
      then(_resolve: unknown, reject: (reason: unknown) => void) {
        rejectionDrained = true;
        reject(new Error('private-header-rejection'));
      },
    } as unknown as PromiseLike<unknown>;
    const headers = (() => rejectedThenable) as unknown as NonNullable<
      t.HttpFetch.DefaultHeaders.Options['headers']
    >;

    let hostileCatchCalls = 0;
    const rejectedPromise = Promise.reject(new Error('private-native-rejection'));
    Object.defineProperty(rejectedPromise, 'catch', {
      value() {
        hostileCatchCalls++;
        throw new Error('hostile-catch');
      },
    });
    const hostileAccessToken = (() => rejectedPromise) as unknown as NonNullable<
      t.HttpFetch.DefaultHeaders.Options['accessToken']
    >;

    expect(() => Fetch.defaultHeaders({ accessToken })).to.throw(/settle synchronously/);
    expect(() => Fetch.defaultHeaders({ headers })).to.throw(/settle synchronously/);
    expect(() => Fetch.defaultHeaders({ accessToken: hostileAccessToken })).to.throw(
      /settle synchronously/,
    );
    await Schedule.micro();
    expect(rejectionDrained).to.eql(true);
    expect(hostileCatchCalls).to.eql(0);
  });

  it('applies caller headers once with case-insensitive precedence', async () => {
    const server = Testing.Http.server((req) => {
      expect(req.headers.get('authorization')).to.eql(SENTINEL.bearerCaller);
      expect(req.headers.get('x-default')).to.eql('caller');
      expect(req.headers.get('content-type')).to.eql('application/x-caller');
      expect(req.headers.get('cookie')).to.eql(SENTINEL.cookie);
      expect(req.headers.get('x-api-key')).to.eql(SENTINEL.apiKey);

      return new Response('no', {
        status: 404,
        statusText: 'Not Found',
        headers: { 'x-response-proof': 'response' },
      });
    });

    const input = new URL(server.url.toString());
    input.searchParams.set('token', SENTINEL.query);
    input.hash = SENTINEL.fragment;

    const origin = server.url.toURL().origin;
    const { mock, responses } = observeHostFetch();
    using _mock = mock;
    const client = Fetch.make(fetchOptions(
      [origin],
      { credentialOrigins: [origin] },
      {
        accessToken: SENTINEL.bearerDefault,
        contentTypePolicy: 'always',
        headers(e) {
          e.set('X-Default', 'default');
          e.set('Content-Type', 'application/x-default');
        },
      },
    ));
    const res = await client.text(input.href, {
      headers: {
        authorization: SENTINEL.bearerCaller,
        'content-type': 'application/x-caller',
        Cookie: SENTINEL.cookie,
        'x-api-key': SENTINEL.apiKey,
        'x-default': 'caller',
      },
    });

    expect(res.ok).to.eql(false);
    if (res.ok) throw new Error('Expected a failed Fetch response');
    expect(res.headers.get('x-response-proof')).to.eql('response');
    expect(res.error?.headers['x-response-proof']).to.eql('response');
    expect(res.error?.headers.authorization).to.eql(undefined);
    expect(res.error?.headers.cookie).to.eql(undefined);
    expect(res.error?.headers['x-api-key']).to.eql(undefined);
    expect(responses.length).to.eql(1);
    const [{ headers, statusText }] = responses;
    assertFailure(res, {
      url: `${origin}/`,
      status: 404,
      statusText,
      cause: { name: 'HttpError', message: `404 ${statusText || 'HTTP Error'}` },
      headers,
    });

    client.dispose();
    await server.dispose();
  });

  it('inspects and snapshots default headers case-insensitively', () => {
    let callbackAuthorization: string | undefined = '';
    const client = Fetch.make(fetchOptions([ORIGIN], {}, {
      accessToken: SENTINEL.bearerDefault,
      headers(e) {
        callbackAuthorization = e.get('authorization');
        e.set('X-Mixed-Case', 'safe');
        expect(e.get('x-mixed-case')).to.eql('safe');
      },
    }));

    const snapshot = client.headers as Record<string, string>;
    expect(callbackAuthorization).to.eql(SENTINEL.bearerDefault);
    expect(snapshot.authorization).to.eql(SENTINEL.bearerDefault);
    expect(snapshot['x-mixed-case']).to.eql('safe');
    expect(client.header('AUTHORIZATION')).to.eql(SENTINEL.bearerDefault);
    expect(client.header('X-MIXED-CASE')).to.eql('safe');

    snapshot.authorization = 'Bearer MUTATED';
    snapshot['x-mixed-case'] = 'mutated';
    expect(client.header('authorization')).to.eql(SENTINEL.bearerDefault);
    expect(client.header('x-mixed-case')).to.eql('safe');

    client.dispose();
  });

  it('keeps response headers on decode failure without leaking request authority', async () => {
    const server = Testing.Http.server(
      () =>
        new Response('not-json', {
          status: 200,
          headers: [
            ['content-type', 'application/json'],
            ['x-response-proof', 'decode'],
            ['set-cookie', 'first=one'],
            ['set-cookie', 'second=two'],
          ],
        }),
    );
    const input = new URL(server.url.toString());
    input.searchParams.set('token', SENTINEL.query);
    input.hash = SENTINEL.fragment;

    const origin = server.url.toURL().origin;
    const { mock, responses } = observeHostFetch();
    using _mock = mock;
    const client = Fetch.make(fetchOptions(
      [origin],
      { credentialOrigins: [origin] },
      { accessToken: SENTINEL.bearerDefault },
    ));
    const res = await client.json(input.href, {
      headers: { Cookie: SENTINEL.cookie, 'X-API-Key': SENTINEL.apiKey },
    });

    expect(res.ok).to.eql(false);
    if (res.ok) throw new Error('Expected a failed Fetch response');
    expect(res.headers.get('x-response-proof')).to.eql('decode');
    expect(res.error?.headers['x-response-proof']).to.eql('decode');
    expect(res.error?.headers.authorization).to.eql(undefined);
    expect(res.error?.headers.cookie).to.eql(undefined);
    expect(res.error?.headers['x-api-key']).to.eql(undefined);
    expect(res.headers.getSetCookie()).to.eql(['first=one', 'second=two']);
    expect(responses.length).to.eql(1);
    const [{ headers }] = responses;
    const url = `${origin}/`;
    assertFailure(res, {
      url,
      status: 520,
      statusText: 'HTTP Client Error',
      cause: { name: 'HttpError', message: `Failed while decoding response: ${url}` },
      headers,
    });

    client.dispose();
    await server.dispose();
  });

  it('rejects userinfo without retaining raw request authority', async () => {
    const input = new URL('http://127.0.0.1:1/private');
    input.username = SENTINEL.username;
    input.password = SENTINEL.password;
    input.searchParams.set('token', SENTINEL.query);
    input.hash = SENTINEL.fragment;

    const client = Fetch.make(fetchOptions(
      [input.origin],
      { credentialOrigins: [input.origin] },
      { accessToken: SENTINEL.bearerDefault },
    ));
    const res = await client.text(input.href, {
      headers: { Cookie: SENTINEL.cookie, 'X-API-Key': SENTINEL.apiKey },
    });

    expect(res.ok).to.eql(false);
    if (res.ok) throw new Error('Expected a failed Fetch response');
    expect(res.error.cause?.cause).to.eql(undefined);
    assertFailure(res, {
      url: 'http://127.0.0.1:1/private',
      status: 400,
      statusText: 'Invalid bounded fetch URL',
      cause: { name: 'HttpPolicyError', message: '400: Invalid bounded fetch URL' },
      policyFailure: 'invalid-url',
    });

    client.dispose();
  });
});

describe('Http.Fetch.byteSize: request authority', () => {
  it('does not inherit an injected client and uses credential-omitting manual probes', async () => {
    const calls: RequestInit[] = [];
    const nativeFetch = globalThis.fetch;
    const trackedFetch: typeof globalThis.fetch = async (input, init) => {
      calls.push(init ?? {});
      return await nativeFetch(input, init);
    };
    const mock = WebFixture.Fetch.mock(trackedFetch);

    const server = Testing.Http.server((req) => {
      expect(req.headers.get('authorization')).to.eql(null);
      expect(req.headers.get('cookie')).to.eql(null);
      expect(req.headers.get('x-api-key')).to.eql(null);
      expect(req.headers.get('referer')).to.eql(null);

      if (req.method === 'HEAD') return new Response(null, { status: 405 });
      expect(req.headers.get('range')).to.eql('bytes=0-0');
      return new Response(new Uint8Array([0]), {
        status: 206,
        headers: { 'content-range': 'bytes 0-0/64' },
      });
    });

    const injected = Fetch.make(fetchOptions([ORIGIN], {}, {
      accessToken: SENTINEL.bearerDefault,
      headers: (e) => e.set('Cookie', SENTINEL.cookie).set('X-API-Key', SENTINEL.apiKey),
    }));

    try {
      type RuntimeProbe = (
        url: t.StringUrl,
        input?: unknown,
      ) => Promise<t.HttpFetch.ByteSize.Result>;
      const runtimeProbe = Fetch.byteSize as unknown as RuntimeProbe;
      const res = await runtimeProbe(server.url.toString(), injected);

      expect(res).to.eql({ url: server.url.toString(), bytes: 64, from: 'range' });
      expect(injected.disposed).to.eql(false);
      expect(calls.length).to.eql(2);
      calls.forEach((init) => {
        expect(init.credentials).to.eql('omit');
        expect(init.redirect).to.eql('manual');
        expect(init.referrerPolicy).to.eql('no-referrer');
      });
    } finally {
      mock.dispose();
      injected.dispose();
      await server.dispose();
    }
  });

  it('does not follow redirects', async () => {
    let sourceHits = 0;
    let targetHits = 0;
    const server = Testing.Http.server((req) => {
      const url = new URL(req.url);
      if (url.pathname === '/target') {
        targetHits++;
        return new Response(null, { status: 200, headers: { 'content-length': '999' } });
      }

      sourceHits++;
      return new Response(null, { status: 302, headers: { location: '/target' } });
    });

    const res = await Fetch.byteSize(server.url.toString());
    expect(res).to.eql({ url: server.url.toString(), from: 'unknown' });
    expect(sourceHits).to.eql(2);
    expect(targetHits).to.eql(0);

    await server.dispose();
  });

  it('cancels the range response body', async () => {
    let calls = 0;
    let cancellations = 0;
    const mock = WebFixture.Fetch.mock((_input, init) => {
      calls++;
      if (init?.method === 'HEAD') {
        return Promise.resolve(new Response(null, { status: 405 }));
      }

      const body = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(new Uint8Array([0]));
        },
        cancel() {
          cancellations++;
        },
      });
      return Promise.resolve(
        new Response(body, {
          status: 206,
          headers: { 'content-range': 'bytes 0-0/64' },
        }),
      );
    });

    try {
      const url = 'https://example.test/resource';
      const res = await Fetch.byteSize(url);
      expect(res).to.eql({ url, bytes: 64, from: 'range' });
      expect(calls).to.eql(2);
      expect(cancellations).to.eql(1);
    } finally {
      mock.dispose();
    }
  });
});

/** Snapshot host response metadata before the Fetch wrapper receives it. */
function observeHostFetch() {
  const nativeFetch = globalThis.fetch;
  const responses: { headers: HeaderEntries; statusText: string }[] = [];
  const mock = WebFixture.Fetch.mock(async (input, init) => {
    const response = await nativeFetch(input, init);
    responses.push({ headers: [...response.headers], statusText: response.statusText });
    return response;
  });
  return { mock, responses };
}
