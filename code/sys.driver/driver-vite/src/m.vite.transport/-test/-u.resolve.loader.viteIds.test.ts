import { describe, expect, Fs, Is, it, Path } from '../../-test.ts';
import type { t } from '../common.ts';
import { createResolvePlugin } from '../u.resolve/u.resolve.ts';
import {
  localPathFromDenoSpecifier,
  parseDenoSpecifier,
  toDenoSpecifier,
} from '../u/u.specifier.ts';
import { DenoLoaderResolverFixture } from './u.fixture.loaderResolver.ts';

const feature = '@fixture/pkg/feature';
const relative = '../../alias/mod.ts';

describe('DenoLoaderResolver Vite virtual IDs', () => {
  it('local discovery uses envDir and returns direct paths inside the Vite root', async () => {
    await using fixture = await createFixture();
    const config = { ...fixture.nested, envDir: fixture.dir };
    await using plugin = openPlugin(config, { configDiscovery: 'local' });

    const id = await plugin.resolve(feature, fixture.appUrl);
    expect(id).to.eql(Path.fromFileUrl(fixture.featureUrl));
  });

  it('a nested root finds workspace aliases by discovery or explicit config', async () => {
    await using fixture = await createFixture();
    const { nested, configPath, appUrl, aliasUrl } = fixture;
    await using workspace = openPlugin(nested);
    await using explicit = openPlugin(nested, { configDiscovery: 'local', configPath });
    const alias = 'alias/mod.ts';
    const expected = toDenoSpecifier('TypeScript', alias, Path.fromFileUrl(aliasUrl));

    expect(await workspace.resolve(alias, appUrl)).to.eql(expected);
    expect(await explicit.resolve(alias, appUrl)).to.eql(expected);
  });

  it('build keeps the original request and caches each resolved file', async () => {
    await using fixture = await createFixture();
    await using plugin = openPlugin(fixture.build);
    const parent = await plugin.resolve(feature, fixture.appUrl);
    const child = await plugin.resolve(relative, parent);
    const parentPath = Path.fromFileUrl(fixture.featureUrl);
    const childPath = Path.fromFileUrl(fixture.aliasUrl);

    expect(parent).to.eql(toDenoSpecifier('TypeScript', feature, parentPath));
    expect(child).to.eql(toDenoSpecifier('TypeScript', relative, childPath));
    expect(plugin.cache.get(parentPath)?.kind).to.eql('esm');
    expect(plugin.cache.get(childPath)?.kind).to.eql('esm');
  });

  it('serve loads a two-level relative child after browser URL normalization', async () => {
    await using fixture = await createFixture();
    await using plugin = openPlugin(fixture.serve);
    const parent = await plugin.resolve(feature, fixture.appUrl);
    const child = await plugin.resolve(relative, parent);
    const request = browserRequest(child);
    const id = await plugin.resolve(request);
    const resolved = Path.fromFileUrl(fixture.aliasUrl);

    expect(id).to.eql(child);
    expect(parseDenoSpecifier(id)).to.eql({ loader: 'TypeScript', id: relative, resolved });
    expect(localPathFromDenoSpecifier(request)).to.eql(resolved);

    const loaded = await plugin.load(id);
    expect(loaded).to.have.property('code').that.includes('export const alias');
  });

  it('serve resolves children of remote modules against their HTTPS URL', async () => {
    await using fixture = await createFixture();
    await using plugin = openPlugin(fixture.serve);
    const remote = 'https://jsr.io/@std/path/1.1.4/mod.ts';
    const parent = await plugin.resolve(remote, fixture.appUrl);
    const child = await plugin.resolve('./posix/mod.ts', parent);
    const id = await plugin.resolve(browserRequest(child));

    expect(parent).to.eql(toDenoSpecifier('TypeScript', remote, remote));
    expect(plugin.cache.get(remote)?.kind).to.eql('esm');
    expect(parseDenoSpecifier(id).resolved).to.eql('https://jsr.io/@std/path/1.1.4/posix/mod.ts');
  });
});

/**
 * Helpers:
 */
async function createFixture() {
  const fixture = await DenoLoaderResolverFixture.create('ViteTransport.viteIds.');
  const envDir = fixture.dir;
  const root = Fs.join(envDir, 'vite-root');
  const cacheDir = Fs.join(envDir, 'vite-cache');
  return {
    ...fixture,
    // Below the package config: local discovery alone cannot find the workspace import map.
    nested: { root: Fs.join(fixture.pkgDir, 'src'), command: 'build' },
    build: { root, envDir, command: 'build' },
    serve: { root, envDir, cacheDir, command: 'serve' },
    async [Symbol.asyncDispose]() {
      await fixture.dispose();
    },
  };
}

type Plugin = ReturnType<typeof createResolvePlugin>;
type Config = Parameters<Plugin['configResolved']>[0];

function openPlugin(config: Config, options?: t.ViteTransport.DenoPluginOptions) {
  const cache: t.DenoCache = new Map();
  const plugin = createResolvePlugin(cache, undefined, options);
  const context = {} as t.Rollup.PluginContext;
  plugin.configResolved(config);
  return {
    cache,
    async resolve(source: string, importer?: string) {
      const id = await plugin.resolveId.call(context, source, importer, { isEntry: false });
      if (!Is.str(id)) throw new Error(`Expected a Vite ID for ${source} from ${importer}`);
      return id;
    },
    load: plugin.load,
    [Symbol.asyncDispose]: plugin.closeBundle,
  };
}

/** Vite wraps virtual IDs before navigation and decodes the resulting request path. */
function browserRequest(id: string) {
  const path = `/@id/${id.replace('\0', '__x00__')}`;
  return decodeURI(new URL(path, 'http://localhost').pathname);
}
