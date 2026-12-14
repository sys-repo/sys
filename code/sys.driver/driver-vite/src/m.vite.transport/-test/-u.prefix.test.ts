import { describe, expect, it } from '../../-test.ts';
import type { t } from '../common.ts';
import prefixPlugin from '../u/u.prefix.ts';

describe('ViteTransport.prefix', () => {
  describe('plugin shape', () => {
    it('declares the pre-resolve deno prefix plugin', () => {
      const plugin = prefixPlugin(new Map());
      expect(plugin.name).to.eql('deno:prefix');
      expect(plugin.enforce).to.eql('pre');
    });
  });

  describe('specifier delegation', () => {
    it('strips npm versions and delegates to vite resolution', async () => {
      let fallbackCalls = 0;
      const plugin = prefixPlugin(new Map(), {
        async resolveNpmPath(id) {
          fallbackCalls++;
          expect(id).to.eql('npm:react@19.2.0');
          return null;
        },
        async resolveViteSpecifier() {
          return undefined;
        },
      });

      const res = await plugin.resolveId.call(
        wrangle.context(async (id: string) => {
          expect(id).to.eql('react');
          return null;
        }),
        'npm:react@19.2.0',
        undefined,
        wrangle.options(),
      );

      expect(res).to.eql(null);
      expect(fallbackCalls).to.eql(1);
    });

    it('prefers vite resolution for dual-package npm imports', async () => {
      const plugin = prefixPlugin(new Map(), {
        async resolveNpmPath() {
          throw new Error('resolveNpmPath should not be used when vite resolves first');
        },
        async resolveViteSpecifier() {
          return undefined;
        },
      });

      const res = await plugin.resolveId.call(
        wrangle.context(async (id: string): Promise<t.Rollup.ResolvedId | null> => {
          expect(id).to.eql('tinycolor2');
          return {
            id: '/virtual/tinycolor2/esm/tinycolor.js',
            external: false,
            attributes: {},
            meta: {},
            moduleSideEffects: true,
          };
        }),
        'npm:tinycolor2@1.6.0',
        undefined,
        wrangle.options(),
      );

      expect(res).to.eql({
        id: '/virtual/tinycolor2/esm/tinycolor.js',
        external: false,
        attributes: {},
        meta: {},
        moduleSideEffects: true,
      });
    });

    it('preserves scoped npm version and subpath for Deno fallback', async () => {
      const plugin = prefixPlugin(new Map(), {
        async resolveNpmPath(id) {
          expect(id).to.eql('npm:@noble/hashes@2.0.1/legacy.js');
          return '/consumer/node_modules/@noble/hashes/legacy.js';
        },
        async resolveViteSpecifier() {
          return undefined;
        },
      });

      const res = await plugin.resolveId.call(
        wrangle.context(async (id: string) => {
          expect(id).to.eql('@noble/hashes/legacy.js');
          return null;
        }),
        'npm:@noble/hashes@2.0.1/legacy.js',
        undefined,
        wrangle.options(),
      );

      expect(res).to.eql('/consumer/node_modules/@noble/hashes/legacy.js');
    });

    it('does not claim a bare npm name is a resolved file when both resolvers miss', async () => {
      const plugin = prefixPlugin(new Map(), {
        async resolveNpmPath() {
          return null;
        },
        async resolveViteSpecifier() {
          return undefined;
        },
      });

      const res = await plugin.resolveId.call(
        wrangle.context(async (id: string) => {
          expect(id).to.eql('@noble/hashes/legacy.js');
          return null;
        }),
        'npm:@noble/hashes@2.0.1/legacy.js',
        undefined,
        wrangle.options(),
      );

      expect(res).to.eql(null);
    });

    it('delegates http imports to resolveViteSpecifier', async () => {
      const plugin = prefixPlugin(new Map(), {
        async resolveNpmPath() {
          return null;
        },
        async resolveViteSpecifier(id) {
          return `${id}?resolved`;
        },
      });

      const res = await plugin.resolveId.call(
        wrangle.context(async () => null),
        'https://example.com/mod.ts',
        '/tmp/importer.ts',
        wrangle.options(),
      );

      expect(res).to.eql('https://example.com/mod.ts?resolved');
    });

    it('ignores unrelated specifiers', async () => {
      const plugin = prefixPlugin(new Map(), {
        async resolveNpmPath() {
          return null;
        },
        async resolveViteSpecifier() {
          return undefined;
        },
      });

      const res = await plugin.resolveId.call(
        wrangle.context(async () => null),
        './local.ts',
        undefined,
        wrangle.options(),
      );
      expect(res).to.eql(undefined);
    });

    it('falls back to a deno-resolved npm file path when vite resolution fails', async () => {
      const plugin = prefixPlugin(new Map(), {
        async resolveNpmPath(id, cwd) {
          expect(id).to.eql('npm:react@19.2.4');
          expect(cwd).to.eql('/tmp/project');
          return '/tmp/project/node_modules/.deno/react@19.2.4/node_modules/react/index.js';
        },
        async resolveViteSpecifier() {
          return undefined;
        },
      });
      plugin.configResolved?.call({} as t.Rollup.PluginContext, { root: '/tmp/project' });

      const res = await plugin.resolveId.call(
        wrangle.context(async (id: string) => {
          expect(id).to.eql('react');
          return null;
        }),
        'npm:react@19.2.4',
        undefined,
        wrangle.options(),
      );

      expect(res).to.eql(
        '/tmp/project/node_modules/.deno/react@19.2.4/node_modules/react/index.js',
      );
    });
  });
});

const wrangle = {
  context(resolve: t.Rollup.PluginContext['resolve']) {
    return {
      resolve,
      meta: { rolldownVersion: 'test', viteVersion: 'test' },
      cache: new Map(),
      getWatchFiles: () => [],
      setAssetSource: () => {
        throw new Error('not implemented in test');
      },
    } as unknown as t.Rollup.PluginContext;
  },
  options() {
    return { isEntry: false } as const;
  },
} as const;
