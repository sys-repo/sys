import {
  Bytes,
  describe,
  expect,
  expectError,
  Fs,
  it,
  Obj,
  type t,
  Testing,
  Yaml,
} from '../../../-test.ts';
import { Http } from '../../../mod.ts';
import { withTimeout } from '../../m.HttpServer/-test/u.fixture.usingServer.ts';
import { startLanWith } from '../m/m.HttpProxyLan.ts';
import { HttpProxyResolver } from '../m/m.Resolver.ts';
import { HttpProxy } from '../mod.ts';
import { interfaceAddress, LAN, lanConfig, TEST_LAN, testBind } from './u.fixture.lan.ts';

type Arrival = { pathname: string; authorization: string | null; origin: string | null };

const AUTH = 'Bearer proxy-test-only';
const ORIGIN = 'https://caller.example';
const CALLER = { Authorization: AUTH, Origin: ORIGIN };
const LISTEN = { hostname: '127.0.0.1', port: 0, silent: true, origin: 'exact-loopback' } as const;
const RUN = '/commands/run';
const READ = '/commands/read';
const ROUTE = { path: RUN, method: 'POST', target: 'https://commands.example/submit' } as const;

describe('HttpProxy → exact routes', () => {
  it('reserves the pathname before a mount slash redirect', () => {
    const resolve = HttpProxyResolver({
      exactRoutes: [ROUTE],
      mounts: [{ mountPath: `${RUN}/`, upstream: 'https://view.example/mount/' }],
      root: { upstream: 'https://view.example/root/' },
    });

    expect(resolve(RUN, 'POST')).to.eql({ kind: 'exact', upstream: ROUTE.target });
    expect(resolve(RUN, 'GET')).to.eql({ kind: 'method-not-allowed', allow: 'POST' });
  });

  it('rejects paths that are not serialized URL pathnames', () => {
    const paths = ['commands/run', `${RUN}?`, `${RUN}#`, '/commands/../run'];
    for (const path of paths) {
      expect(() => createRoute({ path }), path).to.throw('path must be a serialized URL pathname');
    }
  });

  it('rejects unsupported HTTP methods', () => {
    const msg = 'method must be an uppercase HTTP method supported by Fetch';
    for (const method of ['post', '', 'POST GET', 'TRACE']) {
      expect(() => createRoute({ method }), `method '${method}'`).to.throw(msg);
    }
  });

  it('rejects targets with credentials, query, or fragment and requires absolute HTTP(S)', () => {
    const targets = [`${ROUTE.target}?`, `${ROUTE.target}#`, 'http://user@commands.example/run'];
    const msg = 'target must not include credentials, query, or fragment';
    for (const target of targets) {
      expect(() => createRoute({ target }), target).to.throw(msg);
    }
    const create = () => createRoute({ target: '/run' });
    expect(create).to.throw('target must be an absolute HTTP(S) URL');
  });

  it('rejects two reservations for the same pathname, even with different methods', () => {
    const exactRoutes = [ROUTE, { ...ROUTE, method: 'GET' }];
    expect(() => HttpProxy.create({ exactRoutes })).to.throw('duplicates a reserved pathname');
  });

  it('rejects mixed advanced config and lifecycle exact routes', () => {
    const create = () => HttpProxy.create({ exactRoutes: [ROUTE], config: {} });
    expect(create).to.throw('use either config or lifecycle root/mounts/exactRoutes');
  });

  it('exact-only service → the advertised URL preserves the reserved pathname', async () => {
    const path = '//reports';
    const exactRoutes = [{ ...ROUTE, path }];
    await using proxy = await HttpProxy.start({ exactRoutes, port: 0, silent: true });
    const urls = proxy.status().urls ?? [];
    expect(urls).to.eql([{ href: `${proxy.origin}${path}`, label: 'POST' }]);

    const response = await fetch(urls[0].href, { method: 'HEAD', redirect: 'manual' });
    expect(response.status).to.eql(405);
    expect(response.headers.get('allow')).to.eql('POST');
  });

  it('YAML → only the configured method and pathname reach the fixed upstream', async () => {
    const commandApp = Http.Server.create({ static: false, cors: false });
    const viewApp = Http.Server.create({ static: false, cors: false });
    const commandCalls: Arrival[] = [];
    let viewCalls = 0;
    commandApp.all('*', async (c) => {
      commandCalls.push(arrival(c.req.raw));
      const { method, url, headers } = c.req.raw;
      const { pathname, search } = new URL(url);
      if (pathname === '/read') return c.redirect('/other', 307);

      const header = headers.get('x-proxy-test');
      const body = await c.req.raw.text();
      return c.json({ method, pathname, search, header, body }, 201);
    });
    viewApp.all('*', (c) => {
      viewCalls++;
      return c.json(arrival(c.req.raw));
    });

    await using command = Http.Server.start(commandApp, LISTEN);
    await using view = Http.Server.start(viewApp, LISTEN);
    await using proxy = await startFromYaml({
      root: { target: `${view.origin}/site/`, stripAuthorization: true },
      mounts: [{ path: '/commands/', target: `${view.origin}/mount/` }],
      exactRoutes: [
        { ...ROUTE, target: `${command.origin}/submit` },
        { path: READ, method: 'GET', target: `${command.origin}/read` },
      ],
    });
    const origin = `http://${LISTEN.hostname}:${proxy.port}`;
    const runUrl = `${origin}${RUN}`;
    const readUrl = `${origin}${READ}`;

    for (const method of ['GET', 'HEAD', 'OPTIONS', 'PUT']) {
      const response = await fetch(runUrl, { method, headers: CALLER, redirect: 'manual' });
      expect(response.status, method).to.eql(405);
      expect(response.headers.get('allow'), method).to.eql('POST');
      await response.text();
    }
    const head = await fetch(readUrl, { method: 'HEAD', redirect: 'manual' });
    expect(head.status).to.eql(405);
    expect(head.headers.get('allow')).to.eql('GET');

    const slash = await fetch(`${origin}/commands?x=1`, { headers: CALLER, redirect: 'manual' });
    expect(slash.status).to.eql(308);
    expect(slash.headers.get('location')).to.eql('/commands/?x=1');
    await slash.text();
    expect(commandCalls).to.eql([]);
    expect(viewCalls).to.eql(0);

    const viewRoutes = [
      [`${RUN}/`, '/mount/run/', AUTH],
      [`${RUN}/next`, '/mount/run/next', AUTH],
      ['/commands/runs', '/mount/runs', AUTH],
      ['/commands%2Frun', '/site/commands%2Frun', null],
      ['/commands/report:daily', '/mount/report:daily', AUTH],
      ['/report:daily', '/site/report:daily', null],
      ['/', '/site/', null],
    ] as const;
    for (const [path, pathname, authorization] of viewRoutes) {
      const response = await fetch(`${origin}${path}`, {
        method: 'POST',
        headers: CALLER,
        redirect: 'manual',
      });
      expect(response.status, path).to.eql(200);
      expect(await response.json(), path).to.eql({ pathname, authorization, origin: ORIGIN });
    }
    const anonymous = await fetch(`${origin}/commands/runs`, { redirect: 'manual' });
    const anonymousMount = { pathname: '/mount/runs', authorization: null, origin: null };
    expect(await anonymous.json()).to.eql(anonymousMount);
    expect(commandCalls).to.eql([]);

    const response = await fetch(`${runUrl}?x=1`, {
      method: 'POST',
      headers: { ...CALLER, 'x-proxy-test': 'exact' },
      body: 'hello',
      redirect: 'manual',
    });
    expect(response.status).to.eql(201);
    expect(response.headers.get('location')).to.eql(null);
    expect(await response.json()).to.eql({
      method: 'POST',
      pathname: '/submit',
      search: '?x=1',
      header: 'exact',
      body: 'hello',
    });

    const anonymousCommand = await fetch(runUrl, { method: 'POST', redirect: 'manual' });
    expect(anonymousCommand.status).to.eql(201);
    await anonymousCommand.text();

    const redirect = await fetch(readUrl, { headers: CALLER, redirect: 'manual' });
    expect(redirect.status).to.eql(307);
    expect(redirect.headers.get('location')).to.eql('/other');
    await redirect.text();
    expect(commandCalls).to.eql([
      { pathname: '/submit', authorization: AUTH, origin: ORIGIN },
      { pathname: '/submit', authorization: null, origin: null },
      { pathname: '/read', authorization: AUTH, origin: ORIGIN },
    ]);
    expect(viewCalls).to.eql(viewRoutes.length + 1);
  });
});

describe('HttpProxy → YAML root authorization', () => {
  const policies = [
    ['omitted', {}, AUTH],
    ['false', { stripAuthorization: false }, AUTH],
    ['true', { stripAuthorization: true }, null],
  ] as const;
  for (const [name, policy, forwarded] of policies) {
    it(`stripAuthorization ${name} → upstream receives the selected headers`, async () => {
      const app = Http.Server.create({ static: false, cors: false });
      app.all('*', (c) => c.json(arrival(c.req.raw)));
      await using view = Http.Server.start(app, LISTEN);
      await using proxy = await startFromYaml({ root: { target: `${view.origin}/`, ...policy } });
      const url = `http://${LISTEN.hostname}:${proxy.port}/page`;
      const cases: [HeadersInit, string | null, string | null][] = [
        [CALLER, forwarded, ORIGIN],
        [{ Authorization: AUTH }, forwarded, null],
        [{ Origin: ORIGIN }, null, ORIGIN],
        [{}, null, null],
      ];
      for (const [headers, authorization, origin] of cases) {
        const response = await fetch(url, { headers, redirect: 'manual' });
        expect(await response.json()).to.eql({ pathname: '/page', authorization, origin });
      }
    });
  }
});

describe('HttpProxy.Lan → socket-selected ingress', () => {
  it('a peer that never replies → the wire deadline names the request and closes the socket', async () => {
    using listener = Deno.listen({ hostname: LISTEN.hostname, port: 0 });
    const port = listener.addr.port;
    const pending = expectError(
      () => sendHttp(LISTEN.hostname, port, 'GET', '/stalled', { host: 'localhost' }, '', 50),
      '[test-timeout] GET /stalled',
    );
    using peer = await listener.accept();
    await withTimeout(pending, 'wire deadline fires');
    const request = await withTimeout(new Response(peer.readable).text(), 'peer observes EOF');
    expect(request).to.contain('GET /stalled HTTP/1.0');
  });

  it('keeps YAML reservations with undefined overrides and admits only anonymous LAN root reads', async () => {
    const rootCalls: ReturnType<typeof received>[] = [];
    const exactCalls: (ReturnType<typeof received> & { body: string })[] = [];
    const mountCalls: ReturnType<typeof received>[] = [];
    const listen = { hostname: LISTEN.hostname, port: 0, onListen() {} };
    await using view = Deno.serve(listen, (req) => {
      rootCalls.push(received(req));
      const headers = { 'set-cookie': 'fixture=secret; Path=/' };
      return new Response(req.method === 'HEAD' ? null : 'view', { headers });
    });
    await using accounts = Deno.serve(listen, async (req) => {
      exactCalls.push({ ...received(req), body: await req.text() });
      return new Response('accounts');
    });
    await using files = Deno.serve(listen, (req) => {
      mountCalls.push(received(req));
      return new Response('files');
    });
    const path = '/api/passkey/cmd';
    const viewHost = `${LISTEN.hostname}:${view.addr.port}`;
    const accountsHost = `${LISTEN.hostname}:${accounts.addr.port}`;
    const { input, port } = await lanConfig({
      root: { target: `http://${viewHost}/` },
      exactRoutes: [
        { method: 'POST', path, target: `http://${accountsHost}/submit` },
        { method: 'GET', path: READ, target: `http://${accountsHost}/read` },
      ],
      mounts: [{ path: '/files/', target: `http://${LISTEN.hostname}:${files.addr.port}/` }],
    });
    await using _service = await startLanWith({
      interfaces: () => [interfaceAddress()],
      bind: testBind,
    }, { ...input, exactRoutes: undefined, mounts: undefined });
    const localHost = `${LISTEN.hostname}:${port}`;
    const host = `${LAN}:${port}`;
    const lanRequest = (path: string, method: string, headers?: Record<string, string>) =>
      sendHttp(TEST_LAN, port, method, path, { host, ...headers });

    const asset = '/pkg/chunk.js';
    const refused: {
      reason: string;
      path: string;
      status: number;
      method?: string;
      headers?: Record<string, string>;
    }[] = [
      { reason: 'write to a root asset', method: 'POST', path: asset, status: 405 },
      { reason: 'write to an exact route', method: 'POST', path, status: 405 },
      { reason: 'GET on a POST reservation', method: 'GET', path, status: 404 },
      { reason: 'HEAD on a POST reservation', method: 'HEAD', path, status: 404 },
      { reason: 'matching GET reservation', method: 'GET', path: READ, status: 404 },
      { reason: 'mount', method: 'GET', path: '/files/', status: 404 },
      { reason: 'mount slash redirect', method: 'GET', path: '/files', status: 404 },
      { reason: 'wrong authority', path: '/', status: 421, headers: { host: `localhost:${port}` } },
      { reason: 'Upgrade header alone', path: '/', status: 400, headers: { upgrade: 'websocket' } },
      {
        reason: 'Connection nominates Upgrade',
        path: '/',
        status: 400,
        headers: { connection: 'x-test, UpGrAdE' },
      },
    ];
    for (const { reason, path, method = 'GET', headers, status } of refused) {
      const res = await lanRequest(path, method, headers);
      expect(res.status, reason).to.eql(status);
      expect(res.headers.get('location'), reason).to.eql(null);
    }
    expect([rootCalls.length, exactCalls.length, mountCalls.length]).to.eql([0, 0, 0]);

    const credentials = { Authorization: AUTH, Cookie: 'fixture=client' };
    const command = await sendHttp(LISTEN.hostname, port, 'POST', `${path}?x=1`, {
      host: localHost,
      ...credentials,
      Origin: ORIGIN,
      connection: 'x-hop',
      'x-hop': 'test',
    }, 'payload');
    expect(command.body).to.eql('accounts');
    expect(exactCalls).to.eql([{
      method: 'POST',
      pathname: '/submit',
      search: '?x=1',
      host: accountsHost,
      authorization: AUTH,
      origin: ORIGIN,
      cookie: 'fixture=client',
      hop: null,
      body: 'payload',
    }]);
    expect([rootCalls.length, mountCalls.length]).to.eql([0, 0]);

    const read = await lanRequest(`${asset}?v=1`, 'GET', {
      ...credentials,
      connection: 'x-hop',
      'x-hop': 'test',
    });
    expect(read.status).to.eql(200);
    expect(read.headers.get('set-cookie')).to.eql(null);
    expect(read.body).to.eql('view');

    const head = await lanRequest('/?dev', 'HEAD', credentials);
    expect(head.status).to.eql(200);
    expect(head.headers.get('set-cookie')).to.eql(null);
    expect(head.body).to.eql('');

    const anonymous = {
      host: viewHost,
      authorization: null,
      origin: null,
      cookie: null,
      hop: null,
    };
    expect(rootCalls).to.eql([
      { ...anonymous, method: 'GET', pathname: asset, search: '?v=1' },
      { ...anonymous, method: 'HEAD', pathname: '/', search: '?dev' },
    ]);
    expect([exactCalls.length, mountCalls.length]).to.eql([1, 0]);

    const localView = await sendHttp(LISTEN.hostname, port, 'GET', '/?local', {
      ...credentials,
      host,
    });
    expect(localView.body).to.eql('view');
    expect(localView.headers.get('set-cookie')).to.eql('fixture=secret; Path=/');
    expect(rootCalls.at(-1)?.authorization).to.eql(AUTH);
    expect(rootCalls.at(-1)?.cookie).to.eql('fixture=client');

    const reserved = await sendHttp(LISTEN.hostname, port, 'GET', path, { host: localHost });
    expect(reserved.status).to.eql(405);
    expect(reserved.headers.get('allow')).to.eql('POST');
    const slash = await sendHttp(LISTEN.hostname, port, 'GET', '/files?x=1', { host: localHost });
    expect(slash.status).to.eql(308);
    expect(slash.headers.get('location')).to.eql('/files/?x=1');
    expect([rootCalls.length, exactCalls.length, mountCalls.length]).to.eql([3, 1, 0]);

    const mounted = await sendHttp(LISTEN.hostname, port, 'GET', '/files/report', {
      host: localHost,
    });
    expect(mounted.body).to.eql('files');
    expect(mountCalls.map(({ pathname }) => pathname)).to.eql(['/report']);
    expect([rootCalls.length, exactCalls.length]).to.eql([3, 1]);
  });

  it('explicit empty lists replace YAML reservations', async () => {
    const calls: string[] = [];
    const app = Http.Server.create({ static: false, cors: false });
    app.get('*', (c) => {
      calls.push(new URL(c.req.url).pathname);
      return c.text('root');
    });
    await using view = Http.Server.start(app, LISTEN);
    const { input, port } = await lanConfig({
      root: { target: `${view.origin}/` },
      exactRoutes: [{ ...ROUTE, target: `${view.origin}/submit` }],
      mounts: [{ path: '/files/', target: `${view.origin}/mount/` }],
    });
    await using _service = await startLanWith({
      interfaces: () => [interfaceAddress()],
      bind: testBind,
    }, { ...input, exactRoutes: [], mounts: [] });

    for (const path of [RUN, '/files', '/files/report']) {
      const response = await sendHttp(TEST_LAN, port, 'GET', path, { host: `${LAN}:${port}` });
      expect(response.status, path).to.eql(200);
      expect(response.body, path).to.eql('root');
    }
    expect(calls).to.eql([RUN, '/files', '/files/report']);
  });
});

// Send the actual Host and hop-by-hop fields; Fetch owns those headers on this runtime.
async function sendHttp(
  hostname: string,
  port: number,
  method: string,
  path: string,
  headers: Record<string, string>,
  body = '',
  timeout = 2000,
) {
  using conn = await Deno.connect({ hostname, port });
  const label = `${method} ${path} (${hostname}:${port})`;
  return await withTimeout(exchange(conn, method, path, headers, body), label, timeout);
}

async function exchange(
  conn: Deno.TcpConn,
  method: string,
  path: string,
  headers: Record<string, string>,
  body: string,
) {
  const writer = conn.writable.getWriter();
  try {
    const encoder = new TextEncoder();
    const length = Bytes.utf8ByteLength(body);
    const head = Obj.entries({ 'content-length': String(length), ...headers });
    const lines = head.map(([key, value]) => `${key}: ${value}`).join('\r\n');
    await writer.write(encoder.encode(`${method} ${path} HTTP/1.0\r\n${lines}\r\n\r\n${body}`));
  } finally {
    writer.releaseLock();
  }
  const raw = await new Response(conn.readable).text();
  const boundary = raw.indexOf('\r\n\r\n');
  const [first, ...lines] = raw.slice(0, boundary).split('\r\n');
  const fields = new Headers();
  for (const line of lines) {
    const i = line.indexOf(':');
    fields.append(line.slice(0, i), line.slice(i + 1).trim());
  }
  return { status: Number(first.split(' ')[1]), headers: fields, body: raw.slice(boundary + 4) };
}

function received(request: Request) {
  const { method, headers, url } = request;
  return {
    ...arrival(request),
    method,
    search: new URL(url).search,
    host: headers.get('host'),
    cookie: headers.get('cookie'),
    hop: headers.get('x-hop'),
  };
}

function arrival(request: Request): Arrival {
  const { headers, url } = request;
  return {
    pathname: new URL(url).pathname,
    authorization: headers.get('authorization'),
    origin: headers.get('origin'),
  };
}

async function startFromYaml(
  routes: Pick<t.HttpProxy.CreateOptions, 'root' | 'mounts' | 'exactRoutes'>,
) {
  const fs = await Testing.dir('HttpProxy.routes');
  const config = fs.join('proxy.yaml');
  const { hostname, port } = LISTEN;
  const doc = Yaml.stringify({ name: 'proxy', hostname, port, mounts: [], ...routes });
  if (doc.error) throw doc.error;
  await Fs.write(config, doc.data);
  return await HttpProxy.start({ paths: { config }, silent: true });
}

function createRoute(overrides: Partial<t.HttpProxy.ExactRoute>) {
  return HttpProxy.create({ exactRoutes: [{ ...ROUTE, ...overrides }] });
}
