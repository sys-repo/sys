import { HttpProxy as serverProxy } from '@sys/http/server';
import { HttpProxy } from '@sys/http/server/proxy';
import {
  Cli,
  describe,
  expect,
  expectTypeOf,
  Fs,
  it,
  Str,
  type t,
  Testing,
} from '../../../-test.ts';
import { Http } from '../../../mod.ts';
import { Config } from '../m/m.Config.ts';
import { HttpProxy as proxyOwner } from '../m/m.HttpProxy.ts';
import { Lan } from '../m/m.HttpProxyLan.ts';
import { Mount } from '../m/m.Mount.ts';
import { Root } from '../m/m.Root.ts';
import { captureInfo } from './u.fixture.console.ts';

describe('HttpProxy', () => {
  it('both public entrypoints expose the same proxy and its namespace objects', () => {
    expect(HttpProxy).to.equal(proxyOwner);
    expect(serverProxy).to.equal(HttpProxy);
    expect(HttpProxy.Lan).to.equal(Lan);
    expect(HttpProxy.Config).to.equal(Config);
    expect(HttpProxy.Root).to.equal(Root);
    expect(HttpProxy.Mount).to.equal(Mount);
  });

  it('public startup signatures', () => {
    expectTypeOf(HttpProxy.start).toEqualTypeOf<
      (args?: t.HttpProxy.StartArgs) => Promise<t.HttpServer.Started>
    >();
    expectTypeOf(HttpProxy.Lan.start).toEqualTypeOf<
      (args: t.HttpProxy.Lan.StartArgs) => Promise<t.HttpProxy.Lan.Started>
    >();
  });

  it('rejects mixed advanced config and lifecycle mounts', () => {
    const create = () =>
      HttpProxy.create({
        config: { root: { upstream: 'http://127.0.0.1:4040/root/' } },
        mounts: [{ path: '/api/', target: 'http://127.0.0.1:4040/api/' }],
      });
    expect(create).to.throw(Error, 'use either config or lifecycle root/mounts');
  });

  it('startup output → prints local route URLs, not internal route labels', async () => {
    const { value, output } = await captureInfo(() =>
      HttpProxy.start({
        port: 0,
        root: { target: 'http://127.0.0.1:4040/root/' },
        mounts: [
          { path: '/payments/', target: 'http://127.0.0.1:4040/payments/' },
          { path: '/-/fixture/', target: 'http://127.0.0.1:4040/-/fixture/' },
        ],
      })
    );
    await using proxy = value;
    const text = Cli.stripAnsi(output.join('\n'));
    expect(text).to.contain(`http://localhost:${proxy.port}/`);
    expect(text).to.contain(`http://localhost:${proxy.port}/payments/`);
    expect(text).to.contain(`http://localhost:${proxy.port}/-/fixture/`);
    expect(text).not.to.contain('route.payments');
    expect(text).not.to.contain('route.-.fixture');
  });

  it('relative config path → loads routes from cwd and reports the resolved file', async () => {
    const fs = await Testing.dir('HttpProxy.config-ref');
    const app = Http.Server.create({ static: false, cors: false });
    app.get('/hello', (c) => c.text('config-ref'));
    await using upstream = Http.Server.start(app, { port: 0, silent: true });
    const config = '-config/proxy.yaml';
    await Fs.write(
      fs.join(config),
      Str.dedent(`
      name: proxy
      hostname: 127.0.0.1
      port: 0
      root:
        target: ${upstream.origin}/
      mounts: []
    `),
    );

    await using proxy = await HttpProxy.start({ cwd: fs.dir, paths: { config }, silent: true });
    expect(proxy.status()).to.eql({
      state: 'ready',
      kind: 'proxy',
      name: 'proxy',
      config: fs.join(config),
      urls: [{ href: `${proxy.origin}/`, label: 'root' }],
    });
    const res = await fetch(`${proxy.origin}/hello`);
    expect(res.status).to.eql(200);
    expect(await res.text()).to.eql('config-ref');
  });

  it('mounted POST → advertises the local route and forwards the request to the upstream', async () => {
    const app = Http.Server.create({ static: false, cors: false });
    app.post('/upstream/echo', async (c) => {
      const request = c.req.raw;
      const { pathname, search } = new URL(request.url);
      return c.json({
        method: request.method,
        pathname,
        search,
        header: request.headers.get('x-proxy-test'),
        body: await request.text(),
      });
    });
    await using upstream = Http.Server.start(app, { port: 0, silent: true });
    await using proxy = await HttpProxy.start({
      name: 'test:proxy',
      port: 0,
      silent: true,
      mounts: [{ path: '/-/fixture/', target: `${upstream.origin}/upstream/` }],
    });

    expect(proxy.status()).to.eql({
      state: 'ready',
      kind: 'proxy',
      name: 'test:proxy',
      urls: [{ href: `${proxy.origin}/-/fixture/`, label: 'route.-.fixture' }],
    });
    const res = await fetch(`${proxy.origin}/-/fixture/echo?x=1`, {
      method: 'POST',
      headers: { 'content-type': 'text/plain', 'x-proxy-test': 'post' },
      body: 'hello',
    });
    expect(res.status).to.eql(200);
    expect(await res.json()).to.eql({
      method: 'POST',
      pathname: '/upstream/echo',
      search: '?x=1',
      header: 'post',
      body: 'hello',
    });
  });

  it('close → disposes the running proxy', async () => {
    await using proxy = await HttpProxy.start({ port: 0, silent: true });
    await proxy.close();
    expect(proxy.disposed).to.eql(true);
    expect(proxy.status().state).to.eql('stopped');
  });
});
