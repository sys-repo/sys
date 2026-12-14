import { describe, expect, expectError, Fs, Hash, it, type t, Testing, Time } from '../../-test.ts';
import { Http, Num } from '../common.ts';
import { Serve } from '../mod.ts';
import { Fixture } from './u.ts';

/** Keep cleanup out of the assertions, including when an assertion rejects. */
async function withServer<T>(args: t.ServeTool.StartArgs, run: (s: t.ServeTool.StartResult) => T) {
  const server = await Serve.start(args);
  try {
    return await run(server);
  } finally {
    await server.close();
    await server.finished;
  }
}

describe('Serve.start', () => {
  it('type-level: accepts owner config refs and lifecycle input', () => {
    const until = new AbortController().signal;
    const args: t.ServeTool.StartArgs = {
      cwd: '/tmp' as t.StringDir,
      paths: { config: './config.yaml' },
      until,
    };

    expect(args.paths?.config).to.eql('./config.yaml');
    expect(args.until).to.equal(until);
  });

  it('starts a silent closeable server from owner YAML', async () => {
    const cwd = await Fixture.makeTempDir('serve-start-api');
    await Fixture.writeFile(cwd, 'site/index.html', '<!doctype html><h1>hello</h1>');
    await Fixture.writeFile(cwd, '-config/@sys.tools.serve/site.yaml', 'name: Site\ndir: ./site\n');

    const config = '-config/@sys.tools.serve/site.yaml';
    await withServer({ cwd, config, port: 0 }, async (server) => {
      expect(server.ok).to.eql(true);
      expect(server.cwd).to.eql(cwd);
      expect(server.selector).to.eql({
        kind: 'config',
        config: `${cwd}/-config/@sys.tools.serve/site.yaml`,
      });
      expect(server.config).to.eql(`${cwd}/-config/@sys.tools.serve/site.yaml`);
      expect(server.location.name).to.eql('Site');
      expect(server.location.dir).to.eql(`${cwd}/site`);
      expect(server.host).to.eql('local');
      expect(server.hostname).to.eql('127.0.0.1');
      expect(server.baseUrl).to.match(/^http:\/\/localhost:\d+$/);
      expect(server.url).to.eql(`${server.baseUrl}/`);

      const res = await fetch(server.url);
      expect(res.status).to.eql(200);
      expect(await res.text()).to.contain('hello');
    });
  });

  it('occupied port → fallback unless strict; released port → exact bind', async () => {
    await Testing.withTmpDir(async (cwd) => {
      const config = 'view.yaml';
      const page = 'strict view';
      const args = (port?: number) => ({ cwd, paths: { config }, port });
      const configure = (port: number, strict = false) => {
        const policy = strict ? 'strictPort: true\n' : '';
        return Fixture.writeFile(cwd, config, `name: View\ndir: ./site\nport: ${port}\n${policy}`);
      };
      const expectBusy = async (override?: number) => {
        const error = await expectError(async () => (await Serve.start(args(override))).close());
        expect(error.cause).to.be.instanceOf(Deno.errors.AddrInUse);
      };
      const portServingView = () =>
        withServer(args(), async (server) => {
          const response = await fetch(server.url, { signal: AbortSignal.timeout(5_000) });
          expect(await response.text()).to.eql(page);
          return server.port;
        });

      await Fixture.writeFile(cwd, 'site/index.html', page);
      let port: number;
      {
        // Start in the lower private-port range so preferred fallback has room above it.
        const preference = Num.random.int(49_152, 55_000);
        await using occupant = Http.Server.start(Http.Server.create({ static: false }), {
          hostname: '127.0.0.1',
          port: preference,
          silent: true,
          keyboard: false,
        });
        port = occupant.port;
        await configure(port);
        expect(await portServingView()).not.to.eql(port);

        await configure(0, true);
        await expectBusy(port); // Override the port, not the policy.
        await configure(port, true);
        await expectBusy();
      }

      expect(await portServingView()).to.eql(port); // Strict bind after the occupant releases it.
      await configure(port);
      expect(await portServingView()).to.eql(port); // Preferred bind after Serve's own shutdown.
    });
  });

  it('exposes renderer-neutral serve status snapshots', async () => {
    const cwd = await Fixture.makeTempDir('serve-start-api-status');
    await Fixture.writeFile(cwd, 'site/index.html', '<!doctype html><h1>status</h1>');
    await Fixture.writeFile(
      cwd,
      '-config/@sys.tools.serve/view.yaml',
      'name: View\ndir: ./site\ninfo:\n  path: /view/\n  dist: dist/\n',
    );

    const paths = { config: '-config/@sys.tools.serve/view.yaml' };
    await withServer({ cwd, paths, port: 0 }, async (server) => {
      expect(server.status()).to.eql({
        state: 'ready',
        kind: 'static-serve',
        name: 'View',
        root: `${cwd}/site`,
        config: `${cwd}/-config/@sys.tools.serve/view.yaml`,
        urls: [{ href: `${server.baseUrl}/view/`, label: 'path' }],
        details: [{ label: 'dist', value: 'dist/' }],
      });

      await server.close('test.status');
      await server.finished;

      expect(server.status().state).to.eql('stopped');
    });
  });

  it('adds dist metadata details when the served artifact has a dist.json', async () => {
    const artifact = 'view/.pulled/ui.components';
    const builtAt = Date.now() - 4 * 24 * 60 * 60 * 1000;
    const { cwd, dist } = await Fixture.makeDistServeTarget({
      section: 'serve-start-api-dist-status',
      builtAt,
      artifact,
      indexHtml: '<!doctype html><h1>artifact</h1>',
      configText: `name: View\ndir: .\ninfo:\n  path: /${artifact}/\n`,
    });

    const paths = { config: '-config/@sys.tools.serve/view.yaml' };
    await withServer({ cwd, paths, port: 0 }, (server) => {
      const builtDate = Time.utc(new Date(builtAt)).format('yyyy MMM dd');
      expect(server.status().details).to.eql([
        { label: 'pkg', value: '@sys/example 1.2.3' },
        { label: 'dist', value: `#${dist.hash.digest.slice(-5)}, 2.1 MB, ${builtDate} · 4d ago` },
      ]);
    });
  });

  it('omits elapsed age for dist metadata built less than one minute ago', async () => {
    const builtAt = Date.now();
    const { cwd, dist } = await Fixture.makeDistServeTarget({
      section: 'serve-start-api-fresh-dist-status',
      builtAt,
      indexHtml: '<!doctype html><h1>fresh</h1>',
    });

    const paths = { config: '-config/@sys.tools.serve/view.yaml' };
    await withServer({ cwd, paths, port: 0 }, (server) => {
      const builtDate = Time.utc(new Date(builtAt)).format('yyyy MMM dd');
      expect(server.status().details).to.eql([
        { label: 'pkg', value: '@sys/example 1.2.3' },
        { label: 'dist', value: `#${dist.hash.digest.slice(-5)}, 2.1 MB, ${builtDate}` },
      ]);
    });
  });

  it('legacy Dist metadata → omit status details without converting a static server into a verifier', async () => {
    const indexHtml = '<!doctype html><h1>legacy metadata</h1>';
    const { cwd, artifact, dist } = await Fixture.makeDistServeTarget({
      section: 'serve-start-api-legacy-dist',
      builtAt: Date.now(),
      indexHtml,
    });
    try {
      const legacy = {
        ...dist,
        hash: {
          digest: dist.hash.digest,
          parts: { './index.html': Hash.sha256(indexHtml) },
        },
      };
      await Fs.writeJson(`${cwd}/${artifact}/dist.json`, legacy, { throw: true });
      await withServer({ cwd, dir: `./${artifact}`, port: 0 }, async (server) => {
        expect(server.status().details).to.eql(undefined);
        const response = await fetch(server.url);
        expect(response.status).to.eql(200);
        expect(await response.text()).to.eql(indexHtml);
      });
    } finally {
      await Fs.remove(cwd);
    }
  });

  it('canonical manifest metadata → remains an unverified observation of mutable static content', async () => {
    const { cwd, artifact, dist } = await Fixture.makeDistServeTarget({
      section: 'serve-start-api-unverified-dist',
      builtAt: Date.now(),
    });
    const replacement = '<!doctype html><h1>changed after manifest creation</h1>';
    try {
      await Fs.write(`${cwd}/${artifact}/index.html`, replacement, { throw: true });
      await withServer({ cwd, dir: `./${artifact}`, port: 0 }, async (server) => {
        const status = server.status();
        expect(status.kind).to.eql('static-serve');
        const metadata = status.details?.find((detail) => detail.label === 'dist');
        expect(metadata?.value).to.include(`#${dist.hash.digest.slice(-5)}`);
        const response = await fetch(server.url);
        expect(response.status).to.eql(200);
        expect(await response.text()).to.eql(replacement);
      });
    } finally {
      await Fs.remove(cwd);
    }
  });

  it('starts from an owner config ref selector', async () => {
    const cwd = await Fixture.makeTempDir('serve-start-api-paths-config');
    await Fixture.writeFile(cwd, 'site/index.html', '<!doctype html><h1>paths config</h1>');
    await Fixture.writeFile(cwd, '-config/@sys.tools.serve/site.yaml', 'name: Site\ndir: ./site\n');

    const paths = { config: '-config/@sys.tools.serve/site.yaml' };
    await withServer({ cwd, paths, port: 0 }, async (server) => {
      expect(server.selector).to.eql({
        kind: 'config',
        config: `${cwd}/-config/@sys.tools.serve/site.yaml`,
      });
      expect(server.config).to.eql(`${cwd}/-config/@sys.tools.serve/site.yaml`);
      expect(server.location.name).to.eql('Site');
      expect(server.location.dir).to.eql(`${cwd}/site`);

      const res = await fetch(server.url);
      expect(res.status).to.eql(200);
      expect(await res.text()).to.contain('paths config');
    });
  });

  it('starts from equivalent config and owner config refs', async () => {
    const cwd = await Fixture.makeTempDir('serve-start-api-equal-config-refs');
    await Fixture.writeFile(cwd, 'site/index.html', '<!doctype html><h1>same config</h1>');
    await Fixture.writeFile(cwd, 'profiles/site.yaml', 'name: Same\ndir: ./site\n');

    const paths = { config: `${cwd}/profiles/site.yaml` };
    await withServer({ cwd, config: './profiles/site.yaml', paths, port: 0 }, (server) => {
      expect(server.selector).to.eql({ kind: 'config', config: `${cwd}/profiles/site.yaml` });
      expect(server.config).to.eql(`${cwd}/profiles/site.yaml`);
      expect(server.location.name).to.eql('Same');
      expect(server.location.dir).to.eql(`${cwd}/site`);
    });
  });

  it('starts from a direct directory selector', async () => {
    const cwd = await Fixture.makeTempDir('serve-start-api-dir');
    await Fixture.writeFile(cwd, 'site/index.html', '<!doctype html><h1>direct</h1>');

    await withServer({ cwd, dir: './site', port: 0 }, async (server) => {
      expect(server.selector).to.eql({ kind: 'dir', input: './site', dir: `${cwd}/site` });
      expect(server.config).to.eql(undefined);
      expect(server.location.name).to.eql('site');
      expect(server.location.dir).to.eql(`${cwd}/site`);

      const res = await fetch(server.url);
      expect(res.status).to.eql(200);
      expect(await res.text()).to.contain('direct');
    });
  });

  it('resolves explicit config paths relative to caller cwd', async () => {
    const cwd = await Fixture.makeTempDir('serve-start-api-config-cwd');
    await Fixture.writeFile(cwd, 'site/index.html', '<!doctype html><h1>external</h1>');
    await Fixture.writeFile(cwd, 'profiles/site.yaml', 'name: External\ndir: ./site\n');

    await withServer({ cwd, config: 'profiles/site.yaml', port: 0 }, (server) => {
      expect(server.selector).to.eql({ kind: 'config', config: `${cwd}/profiles/site.yaml` });
      expect(server.config).to.eql(`${cwd}/profiles/site.yaml`);
      expect(server.location.name).to.eql('External');
      expect(server.location.dir).to.eql(`${cwd}/site`);
    });
  });

  it('resolves named config profiles through the serve config directory', async () => {
    const cwd = await Fixture.makeTempDir('serve-start-api-profile');
    await Fixture.writeFile(cwd, 'site/index.html', '<!doctype html><h1>profile</h1>');
    await Fixture.writeFile(cwd, '-config/@sys.tools.serve/view.yaml', 'name: View\ndir: ./site\n');

    await withServer({ cwd, profile: 'view', port: 0 }, async (server) => {
      expect(server.selector).to.eql({
        kind: 'profile',
        profile: 'view',
        config: `${cwd}/-config/@sys.tools.serve/view.yaml`,
      });
      expect(server.config).to.eql(`${cwd}/-config/@sys.tools.serve/view.yaml`);
      expect(server.location.name).to.eql('View');
      expect(server.location.dir).to.eql(`${cwd}/site`);

      const res = await fetch(server.url);
      expect(res.status).to.eql(200);
      expect(await res.text()).to.contain('profile');
    });
  });

  it('closes from external lifecycle input', async () => {
    const cwd = await Fixture.makeTempDir('serve-start-api-until');
    await Fixture.writeFile(cwd, 'site/index.html', '<!doctype html><h1>until</h1>');

    const abort = new AbortController();
    await withServer({ cwd, dir: './site', port: 0, until: abort.signal }, async (server) => {
      const res = await fetch(server.url);
      expect(res.status).to.eql(200);
      expect(await res.text()).to.contain('until');

      abort.abort('test.until');
      await Fixture.expectFinishedSoon(server.finished);
      await server.close('test.after-until');
    });
  });

  it('supports explicit network host and idempotent close', async () => {
    const cwd = await Fixture.makeTempDir('serve-start-api-network');
    await Fixture.writeFile(cwd, 'site/index.html', '<!doctype html><h1>network</h1>');
    await Fixture.writeFile(cwd, '-config/@sys.tools.serve/site.yaml', 'name: Site\ndir: ./site\n');

    const config = './-config/@sys.tools.serve/site.yaml';
    await withServer({ cwd, config, host: 'network', port: 0 }, async (server) => {
      expect(server.host).to.eql('network');
      expect(server.hostname).to.eql('0.0.0.0');
      expect(server.baseUrl).to.match(/^http:\/\/0\.0\.0\.0:\d+$/);
      await server.close();
      await server.close();
      await server.finished;
    });
  });

  it('rejects invalid runtime overrides before starting a server', async () => {
    const cwd = await Fixture.makeTempDir('serve-start-api-invalid');
    await Fixture.writeFile(cwd, 'site/index.html', '<!doctype html><h1>invalid</h1>');
    await Fixture.writeFile(cwd, '-config/@sys.tools.serve/site.yaml', 'name: Site\ndir: ./site\n');

    await expectError(
      () =>
        Serve.start({
          cwd,
          config: '-config/@sys.tools.serve/site.yaml',
          host: 'wide' as t.ServeTool.Host,
        }),
      'Serve.start: invalid host value:',
    );
    await expectError(
      () => Serve.start({ cwd, config: '-config/@sys.tools.serve/site.yaml', port: 65536 }),
      'Serve.start: invalid port value:',
    );
  });

  it('rejects conflicting config refs', async () => {
    const cwd = await Fixture.makeTempDir('serve-start-api-config-ref-conflict');

    await expectError(
      () =>
        Serve.start({
          cwd,
          config: './profiles/a.yaml',
          paths: { config: './profiles/b.yaml' },
        }),
      'Serve.start: config and paths.config resolve to different paths.',
    );
  });

  it('requires exactly one config selector', async () => {
    const cwd = await Fixture.makeTempDir('serve-start-api-selector');

    await expectError(
      () => Serve.start({ cwd } as t.ServeTool.StartArgs),
      'Serve.start: exactly one of dir, config or profile is required.',
    );
    await expectError(
      () =>
        Serve.start({
          cwd,
          config: '-config/@sys.tools.serve/site.yaml',
          profile: 'site',
        } as unknown as t.ServeTool.StartArgs),
      'Serve.start: exactly one of dir, config or profile is required.',
    );
    await expectError(
      () =>
        Serve.start({
          cwd,
          dir: '.',
          paths: { config: './site.yaml' },
        } as unknown as t.ServeTool.StartArgs),
      'Serve.start: exactly one of dir, config or profile is required.',
    );
    await expectError(
      () =>
        Serve.start({
          cwd,
          profile: 'site',
          paths: { config: './site.yaml' },
        } as unknown as t.ServeTool.StartArgs),
      'Serve.start: exactly one of dir, config or profile is required.',
    );
  });

  it('rejects path-like profile values', async () => {
    const cwd = await Fixture.makeTempDir('serve-start-api-profile-path');

    await expectError(
      () => Serve.start({ cwd, profile: './profile.yaml' }),
      'Serve.start: profile must be a bare config name.',
    );
  });

  it('throws a useful error when owner YAML cannot be loaded', async () => {
    const cwd = await Fixture.makeTempDir('serve-start-api-missing');

    await expectError(
      () => Serve.start({ cwd, config: '-config/@sys.tools.serve/missing.yaml' }),
      'Serve.start: failed to load config:',
    );
  });
});
