import { describe, expect, Hash, it, Rx, SAMPLE, slug, type t, Testing } from '../../../-test.ts';
import { assertFetchDisposed } from '../-u.ts';
import { JsrUrl } from '../common.ts';
import { Fetch } from '../mod.ts';
import { Fmt } from './u.fmt.ts';

describe('Jsr.Fetch.Pkg.file (external)', () => {
  const { name, version } = SAMPLE.pkg;

  const print = (
    res: t.HttpFetch.ResponseSuccess<string>,
    manifestHash: t.StringHash,
    pulledTextHash: t.StringHash,
  ) => {
    Fmt.printExternalTable(
      'Jsr.Fetch.Pkg.file',
      [
        { label: 'status', value: String(res.status) },
        { label: 'url', value: res.finalUrl },
        { label: 'hash (manifest)', value: manifestHash },
        { label: 'hash (pulled text)', value: pulledTextHash },
      ],
      res.data,
    );
  };

  const testPull = async (path: keyof typeof SAMPLE.def, ...expectText: string[]) => {
    await Testing.retry(3, async () => {
      const res = await Fetch.Pkg.file(name, version).text(path);
      if (!res.ok) throw res.error;
      const hx = Hash.sha256(res.data);
      const def = SAMPLE.def[path];
      print(res, def.checksum, hx);

      expect(res.status).to.eql(200);
      expect(res.error).to.eql(undefined);
      expect(res.finalUrl).to.eql(JsrUrl.Pkg.file(name, version, path));
      expect(hx).to.eql(def.checksum);
      expectText.forEach((text) => {
        expect(res.data).to.include(text);
      });
    });
  };

  it('create', () => {
    const file = Fetch.Pkg.file(name, version);
    expect(file.pkg).to.eql({ name, version });
    expect(typeof file.text).to.eql('function');
  });

  it('pull: "/src/pkg.ts"', async () => {
    await testPull(
      '/src/pkg.ts',
      `import type { Pkg as TPkg } from 'jsr:@sys/types@^0.0.13';`,
      `export const pkg: TPkg = Pkg.fromJson(deno)`,
    );
  });

  it('pull: "/deno.json"', async () => {
    await testPull('/deno.json', `"name": "@sys/std"`);
  });

  it('pull: "/src/m.Path/mod.ts"', async () => {
    await testPull('/src/m.Path/mod.ts', 'export default Path;');
  });

  describe('errors', () => {
    it('error: 404', async () => {
      const path = `/foo/404-${slug()}.ts`;
      const res = await Fetch.Pkg.file(name, version).text(path);
      expect(res.status).to.eql(404);
      expect(res.data).to.eql(undefined);
      expect(res.error?.cause?.message).to.include('404 Not Found');
    });

    describe('checksum', () => {
      const assertSuccess = (res: t.HttpFetch.Response<unknown>) => {
        expect(res.ok).to.eql(true);
        expect(res.status).to.eql(200);
        expect(res.error).to.eql(undefined);
      };

      const assertChecksumFail = (res: t.HttpFetch.Response<unknown>) => {
        const error = res.error?.cause;
        expect(res.ok).to.eql(false);
        expect(res.status).to.eql(412);
        expect(error?.message).to.include(`412: Pre-condition failed (checksum-mismatch)`);
        expect(error?.message).to.include(`does not match the expected checksum:`);
        expect(error?.message).to.include(res.checksum?.received);
        expect(error?.message).to.include(res.checksum?.expected);
      };

      it('error: 412 ← checksum/hash mismatch', async () => {
        const path = '/src/pkg.ts';
        const def = SAMPLE.def[path];

        const checksum = def.checksum;
        const file = Fetch.Pkg.file(name, version);
        const resA = await file.text(path);
        const wrong = `sha256-${'0'.repeat(64)}`;
        const resB = await file.text(path, { checksum: wrong });
        const resC = await file.text(path, { checksum });

        assertSuccess(resA);
        assertChecksumFail(resB);
        assertSuccess(resC);

        expect(resA.checksum).to.eql(undefined);
        expect(resB.data).to.eql(undefined);
        expect(resB.checksum).to.eql({ valid: false, expected: wrong, received: checksum });
        expect(resC.checksum).to.eql({ valid: true, expected: checksum, received: checksum });
      });
    });
  });

  describe('dispose ← (cancel fetch operation)', () => {
    const path = '/src/pkg.ts';

    it('until param on fetcher constructor', async () => {
      const { dispose, dispose$ } = Rx.lifecycle();
      const file = Fetch.Pkg.file(name, version, { until: dispose$ });
      const promise = file.text(path);
      dispose();
      assertFetchDisposed(await promise);
    });

    it('until param on path fetch request', async () => {
      const { dispose, dispose$ } = Rx.lifecycle();
      const file = Fetch.Pkg.file(name, version);
      const promise = file.text(path, { until: dispose$ });
      dispose();
      assertFetchDisposed(await promise);
    });
  });
});
