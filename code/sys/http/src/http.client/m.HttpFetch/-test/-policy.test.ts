import { describe, expect, it, type t, Testing, Time, WebFixture } from '../../../-test.ts';
import { monotonicClock } from '../../../u/-test/u.fixture.clock.ts';
import { Fetch } from '../mod.ts';
import { verifyChecksum } from '../u/u.checksum.ts';
import { createInvokeFetch, invokeFetch } from '../u/u.invoke.ts';
import { makeFetchWith } from '../u/u.make.ts';
import {
  assertCancelled,
  assertFailure,
  responsePolicy,
  trackAbortListeners,
} from './u.fixture.ts';

const ORIGIN = 'https://example.test';
const RESOURCE_URL = `${ORIGIN}/resource`;
const SECRET = {
  authorization: 'Bearer AUTHORIZATION-SECRET',
  cookie: 'session=COOKIE-SECRET',
  reason: 'CALLER-ABORT-SECRET',
} as const;

type Progress = t.HttpFetch.ResponsePolicy.ProgressEvent;
const policy = (overrides: Partial<t.HttpFetch.ResponsePolicy> = {}) =>
  responsePolicy([ORIGIN], overrides);
const makeClient = (
  policyOverrides: Partial<t.HttpFetch.ResponsePolicy> = {},
  options: Omit<t.HttpFetch.CreateOptions, 'policy'> = {},
) => Fetch.make({ ...options, policy: policy(policyOverrides) });

const mockResponse = (respond: () => Response) =>
  WebFixture.Fetch.mock(() => Promise.resolve(respond()));

describe('Http.Fetch: bounded response policy', () => {
  it('exposes one canonical response and snapshots construction authority', async () => {
    const calls: Array<{ url: string; init: RequestInit }> = [];
    using _mock = WebFixture.Fetch.mock((input, init = {}) => {
      calls.push({ url: input instanceof Request ? input.url : String(input), init });
      return Promise.resolve(new Response(new Uint8Array([1, 2, 3])));
    });
    const sources = [ORIGIN];
    using client = Fetch.make({
      policy: policy({ sourceOrigins: sources }),
      accessToken: SECRET.authorization,
    });
    const credentialOptions: t.Mutable<t.HttpFetch.CreateOptions> = {
      policy: policy({ credentialOrigins: [ORIGIN] }),
      accessToken: SECRET.authorization,
    };
    using credentialClient = Fetch.make(credentialOptions);
    using longTimeoutClient = makeClient({ timeout: Number.MAX_SAFE_INTEGER });
    sources.length = 0;
    credentialOptions.accessToken = 'Bearer MUTATED-AUTHORIZATION-SECRET';

    const requestedUrl = `${RESOURCE_URL}?version=1`;
    const bounded: t.HttpFetch.Response<Blob> = await client.blob(`${requestedUrl}#fragment`, {
      headers: { cookie: SECRET.cookie },
    });
    if (!bounded.ok) throw bounded.error;
    expect(bounded.requestedUrl).to.eql(requestedUrl);
    expect(bounded.finalUrl).to.eql(requestedUrl);
    expect(new Uint8Array(await bounded.data.arrayBuffer())).to.eql(new Uint8Array([1, 2, 3]));
    expect(Object.keys(bounded)).to.eql([
      'ok',
      'status',
      'statusText',
      'headers',
      'data',
      'error',
      'checksum',
      'requestedUrl',
      'finalUrl',
    ]);
    const [first] = calls;
    expect(first.url).to.eql(requestedUrl);
    expect(first.init).to.include({
      redirect: 'manual',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    });
    const headers = new Headers(first.init.headers);
    expect(headers.get('authorization')).to.eql(null);
    expect(headers.get('cookie')).to.eql(null);

    const credentialed = await credentialClient.text(RESOURCE_URL);
    expect(credentialed.ok).to.eql(true);
    expect(new Headers(calls[1].init.headers).get('authorization')).to.eql(SECRET.authorization);
    expect((await longTimeoutClient.text(RESOURCE_URL)).ok).to.eql(true);
    expect('url' in bounded).to.eql(false);
  });

  it('invalid construction authority → invalid-policy before dispatch', async () => {
    let calls = 0;
    using _mock = mockResponse(() => {
      calls++;
      return new Response('unexpected');
    });
    const invalidPolicies = [
      { timeout: 0 },
      { timeout: Number.NaN },
      { progressInterval: 0 },
      { maxBytes: -1 },
      { maxBytes: Number.POSITIVE_INFINITY },
      { maxRedirects: -1 },
      { sourceOrigins: [] },
      { sourceOrigins: [ORIGIN, ORIGIN] },
      { sourceOrigins: [`${ORIGIN}/path`] },
      { sourceOrigins: ['https://user@example.test'] },
      { credentialOrigins: ['https://other.test'] },
    ];
    for (const overrides of invalidPolicies) {
      using client = makeClient(overrides);
      assertPolicyFailure(await client.text(RESOURCE_URL), 'invalid-policy', 400);
    }

    // Deliberately cross the typed boundary to exercise runtime admission.
    const invalidOptions = [
      { policy: policy(), headers: 123 },
      { policy: policy(), accessToken: 123 },
      { policy: policy(), until: {} },
      { policy: policy(), contentTypePolicy: 'other' },
      {
        get policy() {
          throw new Error('HOSTILE-POLICY-GETTER-SECRET');
        },
      },
    ] as unknown as readonly t.HttpFetch.CreateOptions[];
    for (const options of invalidOptions) {
      using client = Fetch.make(options);
      assertPolicyFailure(await client.text(RESOURCE_URL), 'invalid-policy', 400);
    }
    expect(calls).to.eql(0);
  });

  it('invalid request, relative URL, or denied origin → no dispatch', async () => {
    let calls = 0;
    using _mock = mockResponse(() => {
      calls++;
      return new Response('unexpected');
    });
    using client = makeClient();
    const invalidInit = [
      { method: 'POST' },
      { method: undefined },
      { body: 'no' },
      { body: null },
      { redirect: 'follow' },
      { credentials: 'include' },
      { referrer: ORIGIN },
      { referrerPolicy: 'origin' },
    ] as unknown as readonly t.HttpFetch.Init[];
    for (const init of invalidInit) {
      assertPolicyFailure(await client.text(RESOURCE_URL, init), 'invalid-request', 400);
    }
    const invalidOptions = [
      [],
      { onProgress: 123 },
      { checksum: 123 },
    ] as unknown as readonly t.HttpFetch.Options[];
    for (const options of invalidOptions) {
      assertPolicyFailure(await client.text(RESOURCE_URL, {}, options), 'invalid-request', 400);
    }
    assertPolicyFailure(await client.text('/relative'), 'invalid-url', 400);
    assertPolicyFailure(await client.text('https://other.test/resource'), 'source-denied', 403);
    expect(calls).to.eql(0);
  });

  it('oversized declaration → cancel before reading and clear policy headers', async () => {
    const body = observedBody([1, 2, 3, 4, 5]);
    const headers = { 'content-length': '5', 'x-response-secret': 'response-secret' };
    using _mock = mockResponse(() => new Response(body.stream, { headers }));
    using client = makeClient({ maxBytes: 4 });
    const secret = 'QUERY-SECRET';
    const res = await client.blob(`${RESOURCE_URL}?token=${secret}#fragment`);

    assertPolicyFailure(res, 'response-too-large', 413);
    assertFailure(res, {
      url: RESOURCE_URL,
      status: 413,
      statusText: 'Fetch response byte limit exceeded',
      cause: { name: 'HttpPolicyError', message: '413: Fetch response byte limit exceeded' },
      policyFailure: 'response-too-large',
    });
    expect(body.pulls).to.eql(0);
    expect(body.cancellations).to.eql(1);
  });

  it('invalid content length → enforce the byte cap while streaming', async () => {
    const body = observedBody([1, 2, 3], [4, 5, 6]);
    const headers = { 'content-length': 'invalid' };
    using _mock = mockResponse(() => new Response(body.stream, { headers }));
    using client = makeClient({ maxBytes: 5 });
    const progress: Progress[] = [];
    const res = await client.blob(RESOURCE_URL, {}, {
      onProgress: (event) => progress.push(event),
    });

    assertPolicyFailure(res, 'response-too-large', 413);
    expect(progress.map(({ loaded, complete }) => ({ loaded, complete }))).to.eql([
      { loaded: 3, complete: false },
      { loaded: 6, complete: false },
    ]);
    expect(body.cancellations).to.eql(1);
  });

  it('fetch timeout → late response body is cancelled without progress', async () => {
    const late = Promise.withResolvers<Response>();
    using _mock = WebFixture.Fetch.mock(() => late.promise);
    using client = makeClient({ timeout: 10 });
    const progress: Progress[] = [];
    const res = await client.text(RESOURCE_URL, {}, {
      onProgress: (event) => progress.push(event),
    });
    assertPolicyFailure(res, 'response-timeout', 408);

    const body = observedBody();
    late.resolve(new Response(body.stream));
    await Testing.until(() => body.cancellations === 1);
    expect(progress).to.eql([]);
  });

  it('body stalls → deadline cancels the pending read', async () => {
    let cancellations = 0;
    const stream = new ReadableStream<Uint8Array>({
      cancel() {
        cancellations++;
      },
    });
    using _mock = mockResponse(() => new Response(stream));
    using client = makeClient({ timeout: 10 });
    assertPolicyFailure(await client.text(RESOURCE_URL), 'response-timeout', 408);
    expect(cancellations).to.eql(1);
  });

  it('progress cadence → first chunk and EOF with declared total', async () => {
    using clock = monotonicClock();
    const body = observedBody([1], [2, 3]);
    const headers = { 'content-length': '3' };
    using _mock = mockResponse(() => new Response(body.stream, { headers }));
    using client = makeClient({ progressInterval: 1000 });
    const events: Progress[] = [];
    const res = await client.blob(RESOURCE_URL, {}, {
      onProgress(event) {
        events.push(event);
        clock.set(1); // Next chunk is inside the cadence window; EOF must still be reported.
      },
    });
    expect(res.ok).to.eql(true);
    expect(events.map(({ loaded, total, complete }) => ({ loaded, total, complete }))).to.eql([
      { loaded: 1, total: 3, complete: false },
      { loaded: 3, total: 3, complete: true },
    ]);
  });

  it('empty body with zero byte budget → complete at zero', async () => {
    using _mock = mockResponse(() => new Response(null));
    using client = makeClient({ maxBytes: 0 });
    const events: Progress[] = [];
    const res = await client.text(RESOURCE_URL, {}, { onProgress: (event) => events.push(event) });
    expect(res.ok).to.eql(true);
    expect(events.map(({ loaded, complete }) => ({ loaded, complete }))).to.eql([
      { loaded: 0, complete: true },
    ]);
  });

  const invalidCallbacks = {
    throwing() {
      throw new Error('progress-secret');
    },
    'promise-returning': () => Promise.resolve(),
  };
  for (const [kind, onProgress] of Object.entries(invalidCallbacks)) {
    it(`${kind} progress callback → policy failure and one body cancellation`, async () => {
      const body = observedBody([1]);
      using _mock = mockResponse(() => new Response(body.stream));
      using client = makeClient();
      const res = await client.blob(RESOURCE_URL, {}, { onProgress });
      assertPolicyFailure(res, 'progress-failure', 500);
      assertFailure(res, {
        url: RESOURCE_URL,
        status: 500,
        statusText: 'Fetch progress callback failed',
        cause: { name: 'HttpPolicyError', message: '500: Fetch progress callback failed' },
        policyFailure: 'progress-failure',
      });
      expect(body.cancellations).to.eql(1);
    });
  }

  it('deadline reached during chunk progress → timeout and one body cancellation', async () => {
    using clock = monotonicClock();
    const timeout = 1_000;
    const body = observedBody([1]);
    using _mock = mockResponse(() => new Response(body.stream));
    using client = makeClient({ timeout });
    const progress: number[] = [];
    const res = await client.blob(RESOURCE_URL, {}, {
      onProgress({ loaded }) {
        progress.push(loaded);
        clock.set(timeout);
      },
    });
    assertPolicyFailure(res, 'response-timeout', 408);
    expect(progress).to.eql([1]);
    expect(body.cancellations).to.eql(1);
  });

  it('enforces admitted redirects through the host Fetch runtime', async () => {
    let hits = 0;
    const server = Testing.Http.server((request) => {
      hits++;
      expect(request.headers.get('authorization')).to.eql(null);
      expect(request.headers.get('cookie')).to.eql(null);
      return new URL(request.url).pathname === '/start'
        ? new Response(null, { status: 302, headers: { location: '/final' } })
        : new Response('done');
    });
    try {
      const start = server.url.join('start');
      const sourceOrigins = [server.url.toURL().origin];
      using client = makeClient({ sourceOrigins }, { accessToken: SECRET.authorization });
      const res = await client.text(start, { headers: { cookie: SECRET.cookie } });
      if (!res.ok) throw res.error;
      expect(res.requestedUrl).to.eql(start);
      expect(res.finalUrl).to.eql(server.url.join('final'));
      expect(res.data).to.eql('done');
      expect(hits).to.eql(2);
    } finally {
      await server.dispose();
    }
  });

  it('admits redirects hop-by-hop with exact final evidence and stable failures', async () => {
    const redirects = new Map([
      ['/start', '/middle'],
      ['/middle', '/final?version=1#ignored'],
      ['/loop', '/loop'],
      ['/limit', '/final'],
      ['/malformed', 'http://['],
      ['/escape', 'https://escape.test/final'],
      ['/downgrade', 'http://example.test/final'],
      ['/transport', '/transport-final'],
    ]);
    const bodies: ReturnType<typeof observedBody>[] = [];
    const calls: string[] = [];
    using _mock = WebFixture.Fetch.mock((input) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      calls.push(url.href);
      if (url.pathname === '/transport-final') return Promise.reject(new Error('TRANSPORT-SECRET'));
      const location = redirects.get(url.pathname);
      if (location === undefined) return Promise.resolve(new Response('done'));
      const body = observedBody([0]);
      bodies.push(body);
      return Promise.resolve(new Response(body.stream, { status: 302, headers: { location } }));
    });
    using client = makeClient();
    using noRedirects = makeClient({ maxRedirects: 0 });
    using allowHttpOrigin = makeClient({ sourceOrigins: [ORIGIN, 'http://example.test'] });

    const success = await client.text(`${ORIGIN}/start`);
    if (!success.ok) throw success.error;
    expect(success.requestedUrl).to.eql(`${ORIGIN}/start`);
    expect(success.finalUrl).to.eql(`${ORIGIN}/final?version=1`);
    const denied = [
      [client, '/loop', 'redirect-loop', 508],
      [noRedirects, '/limit', 'redirect-limit', 508],
      [client, '/malformed', 'redirect-invalid', 400],
      [client, '/escape', 'source-denied', 403],
      [allowHttpOrigin, '/downgrade', 'redirect-downgrade', 403],
    ] as const;
    for (const [requester, path, kind, status] of denied) {
      assertPolicyFailure(await requester.text(`${ORIGIN}${path}`), kind, status);
    }
    const transport = await client.text(`${ORIGIN}/transport`);
    assertFailure(transport, {
      url: `${ORIGIN}/transport`,
      status: 520,
      statusText: 'HTTP Client Error',
      cause: { name: 'HttpError', message: `Failed while fetching: ${ORIGIN}/transport` },
    });
    expect(calls).not.to.include('https://escape.test/final');
    expect(calls).not.to.include('http://example.test/final');
    expect(bodies.length).to.eql(8);
    bodies.forEach((body) => expect(body.cancellations).to.eql(1));
  });

  it('forwards caller/default headers only to explicit credential origins', async () => {
    const targetOrigin = 'https://target.test';
    const seen: Array<{ origin: string; headers: Headers; init: RequestInit }> = [];
    using _mock = WebFixture.Fetch.mock((input, init = {}) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      seen.push({ origin: url.origin, headers: new Headers(init.headers), init: { ...init } });
      const response = url.origin === ORIGIN
        ? new Response(null, { status: 302, headers: { location: `${targetOrigin}/final` } })
        : new Response('done');
      return Promise.resolve(response);
    });
    const options = {
      accessToken: SECRET.authorization,
      headers: (event: t.HttpFetch.Mutate.Headers.Args) => event.set('x-default', 'default'),
    };
    const sourceOrigins = [ORIGIN, targetOrigin];
    using sourceOnly = makeClient({ sourceOrigins, credentialOrigins: [ORIGIN] }, options);
    using both = makeClient({ sourceOrigins, credentialOrigins: sourceOrigins }, options);
    const init = { headers: { cookie: SECRET.cookie, 'x-default': 'caller' } };
    const first = await sourceOnly.text(`${ORIGIN}/start`, init);
    const second = await both.text(`${ORIGIN}/start`, init);
    expect(first.ok).to.eql(true);
    expect(second.ok).to.eql(true);
    expect(seen.map(({ origin }) => origin)).to.eql([ORIGIN, targetOrigin, ORIGIN, targetOrigin]);
    const [source, deniedTarget, nextSource, admittedTarget] = seen.map(({ headers }) => headers);
    for (const headers of [source, nextSource, admittedTarget]) {
      expect(headers.get('authorization')).to.eql(SECRET.authorization);
      expect(headers.get('cookie')).to.eql(SECRET.cookie);
      expect(headers.get('x-default')).to.eql('caller');
    }
    expect([...deniedTarget]).to.eql([]);
    for (const { init } of seen) {
      expect(init).to.include({ credentials: 'omit', referrerPolicy: 'no-referrer' });
    }
  });

  it('preserves a non-success HTTP status when a checksum is requested', async () => {
    using _mock = mockResponse(() => new Response('{', { status: 404 }));
    using client = makeClient();
    const result = await client.json(RESOURCE_URL, {}, { checksum: `sha256-${'0'.repeat(64)}` });
    expect(result.ok).to.eql(false);
    expect(result.status).to.eql(404);
    expect(result.data).to.eql(undefined);
    expect(result.checksum).to.eql(undefined);
  });

  const timeout = 1_000;
  const deadlines = [[timeout - 1, 520], [timeout, 408]] as const;
  for (const [elapsed, status] of deadlines) {
    it(`checksum loader rejects at ${elapsed} ms → ${status}`, async () => {
      using clock = monotonicClock();
      using _mock = mockResponse(() => new Response('1'));
      const invoke = createInvokeFetch({
        async loadChecksum() {
          await Promise.resolve(); // Let the race take its entry checkpoint first.
          clock.set(elapsed);
          throw new Error('checksum module unavailable');
        },
      });
      using client = makeFetchWith({ invoke }, { policy: policy({ timeout }) });
      const res = await client.json(RESOURCE_URL, {}, { checksum: `sha256-${'0'.repeat(64)}` });
      if (status === 408) assertPolicyFailure(res, 'response-timeout', status);
      else assertStageFailure(res, 'verifying response checksum');
    });

    it(`verified JSON decode rejects at ${elapsed} ms → ${status}`, async () => {
      using clock = monotonicClock();
      using _mock = mockResponse(() => new Response('{'));
      using client = makeFetchWith({
        invoke: (args) =>
          invokeFetch({
            ...args,
            async decode(bytes, response) {
              await Promise.resolve(); // Advance time inside decoding, after the race starts.
              clock.set(elapsed);
              return await args.decode(bytes, response);
            },
          }),
      }, { policy: policy({ timeout }) });
      const checksum = 'sha256-021fb596db81e6d02bf3d2586ee3981fe519f275c0ac9ca76bbcf2ebb4097d96';
      const res = await client.json(RESOURCE_URL, {}, { checksum });
      if (status === 408) assertPolicyFailure(res, 'response-timeout', status);
      else assertStageFailure(res, 'decoding response');
    });
  }

  it('cloned or replayed policy error from transport → ordinary client failure', async () => {
    using invalid = makeClient({ timeout: 0 });
    const source = await invalid.text(RESOURCE_URL);
    assertPolicyFailure(source, 'invalid-policy', 400);
    const clone = Object.defineProperties({}, Object.getOwnPropertyDescriptors(source.error));
    for (const cause of [clone, source.error]) {
      using _mock = WebFixture.Fetch.mock(() => Promise.reject(cause));
      using client = makeClient();
      const res = await client.text(RESOURCE_URL);
      expect(res.status).to.eql(520);
      expect(res.error?.policyFailure).to.eql(undefined);
    }
  });

  it('pre-aborted caller → cancellation before invalid-policy or dispatch', async () => {
    const caller = new AbortController();
    caller.abort(SECRET.reason);
    let calls = 0;
    using _mock = mockResponse(() => {
      calls++;
      return new Response('unexpected');
    });
    using client = makeClient({ timeout: 0 });
    const res = await client.text(RESOURCE_URL, { signal: caller.signal });
    expect(res.status).to.eql(499);
    expect(res.error?.policyFailure).to.eql(undefined);
    expect(calls).to.eql(0);
  });

  for (const authority of ['caller', 'lifecycle'] as const) {
    it(`${authority} cancels a pending body read → 499 without leaking the reason`, async () => {
      const caller = new AbortController();
      const reading = Promise.withResolvers<true>();
      using _mock = WebFixture.Fetch.mock((_input, init) => {
        const signal = init?.signal;
        const body = new ReadableStream<Uint8Array>({
          start(controller) {
            const onAbort = () => controller.error(signal?.reason);
            signal?.addEventListener('abort', onAbort, { once: true });
          },
          pull: () => reading.resolve(true),
        }, { highWaterMark: 0 });
        return Promise.resolve(new Response(body, { headers: { 'x-evidence': 'retained' } }));
      });
      using client = makeClient();
      const init = authority === 'caller' ? { signal: caller.signal } : {};
      const pending = client.text(RESOURCE_URL, init);
      await Time.waitFor(() => reading.promise);
      if (authority === 'caller') caller.abort(SECRET.reason);
      else client.dispose(SECRET.reason);
      const res = await pending;
      assertCancelled(res, RESOURCE_URL, [['x-evidence', 'retained']]);
    });
  }

  it('caller aborts during verification → 499 without publishing a checksum', async () => {
    const caller = new AbortController();
    const bytes = new Uint8Array([0, 1, 2]);
    const checksum = 'sha256-ae4b3280e56e2faf83f414a6e3dabe9d5fbe18976544c05fed121accb85b53fc';
    using _mock = mockResponse(() => new Response(bytes));
    const verifyAfterAbort: typeof verifyChecksum = (input, expected, errors) => {
      caller.abort(SECRET.reason);
      return verifyChecksum(input, expected, errors);
    };
    const invoke = createInvokeFetch({
      loadChecksum: () => Promise.resolve({ verifyChecksum: verifyAfterAbort }),
    });
    using client = makeFetchWith({ invoke }, { policy: policy() });
    const res = await client.blob(RESOURCE_URL, { signal: caller.signal }, { checksum });
    expect(res.status).to.eql(499);
    expect(res.checksum).to.eql(undefined);
    expect(res.error?.policyFailure).to.eql(undefined);
  });

  it('response too large → removes the caller-signal listener before client disposal', async () => {
    const caller = new AbortController();
    const listeners = trackAbortListeners(caller.signal);
    using _mock = mockResponse(() => new Response('x'));
    using client = makeClient({ maxBytes: 0 });
    const res = await client.text(RESOURCE_URL, { signal: caller.signal });
    assertPolicyFailure(res, 'response-too-large', 413);
    expect(listeners.count()).to.eql({ added: 1, removed: 1 });
  });

  it('ordinary HTTP failure → retain admitted headers and cancel the body', async () => {
    const body = observedBody([1]);
    const headers = { 'x-evidence': 'retained' };
    using _mock = mockResponse(() => new Response(body.stream, { status: 503, headers }));
    using client = makeClient();
    const res = await client.text(RESOURCE_URL);
    expect(res.status).to.eql(503);
    expect(res.headers.get('x-evidence')).to.eql('retained');
    expect(res.error?.headers['x-evidence']).to.eql('retained');
    expect(res.error?.policyFailure).to.eql(undefined);
    expect(body.cancellations).to.eql(1);
  });

  it('unexpected HEAD body → discard without reading', async () => {
    const body = observedBody([1]);
    const headers = { 'x-head': 'retained' };
    using _mock = mockResponse(() => new Response(body.stream, { headers }));
    using client = makeClient();
    const head = await client.head(RESOURCE_URL);
    expect(head.ok).to.eql(true);
    expect(head.data).to.eql(undefined);
    expect(head.headers.get('x-head')).to.eql('retained');
    expect(body.pulls).to.eql(0);
    expect(body.cancellations).to.eql(1);
  });
});

/** Pull-driven fixture: no speculative reads, and cancellation is observed by the source. */
function observedBody(...chunks: number[][]) {
  const remaining = chunks.values();
  let pulls = 0;
  let cancellations = 0;
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      pulls++;
      const chunk = remaining.next();
      if (chunk.done) controller.close();
      else controller.enqueue(new Uint8Array(chunk.value));
    },
    cancel() {
      cancellations++;
    },
  }, { highWaterMark: 0 });
  return {
    stream,
    get pulls() {
      return pulls;
    },
    get cancellations() {
      return cancellations;
    },
  };
}

function assertStageFailure(response: t.HttpFetch.Response<unknown>, stage: string) {
  expect(response.status).to.eql(520);
  expect(response.error?.policyFailure).to.eql(undefined);
  expect(response.error?.cause?.message).to.include(stage);
  expect(response.data).to.eql(undefined);
}

function assertPolicyFailure(
  response: t.HttpFetch.Response<unknown>,
  kind: t.HttpFetch.ResponsePolicy.FailureKind,
  status: t.HttpStatusCode,
): asserts response is t.HttpFetch.ResponseFailure {
  expect(response.ok).to.eql(false);
  if (response.ok) throw new Error(`Expected ${kind}; received a successful response`);
  expect(response.status).to.eql(status);
  expect(response.data).to.eql(undefined);
  expect(response.error.policyFailure).to.eql(kind);
  expect(response.checksum).to.eql(undefined);
  expect('requestedUrl' in response).to.eql(false);
  expect('finalUrl' in response).to.eql(false);
}
