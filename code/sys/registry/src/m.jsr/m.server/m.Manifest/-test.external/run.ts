import { c, describe, expect, Fs, it, Pkg, SAMPLE, slug } from '../../../-test.ts';
import { Jsr } from '../../mod.ts';
import { Manifest } from '../mod.ts';

describe('Jsr.Manifest (integration test)', () => {
  describe('Manifest.create', () => {
    it('unique instances: 200', () => {
      const m = Manifest.create(SAMPLE.pkg, SAMPLE.def);
      expect(m.pkg).to.eql(SAMPLE.pkg);
      expect(m.def).to.eql(SAMPLE.def);

      expect(m.pkg).to.not.equal(SAMPLE.pkg);
      expect(m.def).to.not.equal(SAMPLE.def);
    });

    it('paths (ordered)', () => {
      const m = Manifest.create(SAMPLE.pkg, SAMPLE.def);
      const unordered = Object.keys(SAMPLE.def);
      expect(m.paths).to.not.eql(unordered);
      expect(m.paths).to.eql(unordered.sort());
      expect(m.paths).to.equal(m.paths);
    });
  });

  describe('Manifest.fetch', () => {
    it('success', async () => {
      const { name, version } = SAMPLE.pkg;
      const res = await Manifest.fetch(name, version);
      expect(res.ok).to.eql(true);
      expect(res.status).to.eql(200);
      expect(res.error).to.eql(undefined);
      expect(res.origin).to.eql(Jsr.Fetch.Url.origin);

      if (!res.error) {
        expect(res.manifest.pkg).to.eql(SAMPLE.pkg);
        expect(res.manifest.paths.includes('/deno.json')).to.be.true;
        expect(res.manifest.paths.includes('/src/common.ts')).to.be.true;
      }

      console.info();
      console.info(`T:${c.cyan('JsrManifest.Fetch.Response')}:`, {
        ok: res.ok,
        status: res.status,
        origin: res.origin,
        manifest: res.manifest
          ? {
            pkg: res.manifest.pkg,
            paths: res.manifest.paths.length,
          }
          : undefined,
        error: res.error,
      });
      console.info();
    });

    it('fail: error', async () => {
      const { version } = SAMPLE.pkg;
      const name = `@FAIL/FOO-${slug()}`;
      const res = await Manifest.fetch(name, version);
      expect(res.ok).to.eql(false);
      expect(res.status).to.eql(404);
      expect(res.origin).to.eql(Jsr.Fetch.Url.origin);
      expect(res.manifest).to.eql(undefined);

      expect(res.error?.name).to.eql('HttpError');
      expect(res.error?.message).to.include('HTTP/GET request failed');
      expect(res.error?.message).to.include(`https://jsr.io/${name}`);

      console.info();
      console.info(`T:${c.cyan('JsrManifest.Fetch.Response')}:`, {
        ok: res.ok,
        status: res.status,
        origin: res.origin,
        manifest: res.manifest,
        error: res.error,
      });
      console.info();
    });
  });

  describe('manifest.pull', () => {
    it('pull locally (in-memory only)', async () => {
      const manifest = Manifest.create(SAMPLE.pkg, SAMPLE.def);
      const res = await manifest.pull();

      expect(res.ok).to.eql(true);
      expect(res.files.length).to.eql(Object.keys(SAMPLE.def).length);
      expect(res.written).to.eql(undefined);

      for (const file of res.files) {
        expect(file.ok).to.eql(true);
        expect(file.status).to.eql(200);
        expect(file.error).to.eql(undefined);
        expect(file.checksum?.valid).to.eql(true);

        const def = SAMPLE.def[file.path as keyof typeof SAMPLE.def];
        expect(file.checksum?.received).to.eql(def.checksum);
        expect(file.checksum?.expected).to.eql(def.checksum);
      }
    });

    it('pull locally → save (file-system: directory)', async () => {
      const sample = await SAMPLE.fs('Jsr.Manifest.pull', { slug: true });
      expect(await sample.ls()).to.eql([]);

      const manifest = Manifest.create(SAMPLE.pkg, SAMPLE.def);
      const res = await manifest.pull(sample.dir);

      const { written } = res;
      if (!written) throw new Error('Expected manifest write results');
      expect(res.ok).to.eql(true);
      expect(written.total.files).to.eql(Object.keys(SAMPLE.def).length);
      expect(written.absolute).to.eql(Fs.join(sample.dir, Pkg.toString(SAMPLE.pkg)));
      expect(written.relative).to.eql(Pkg.toString(SAMPLE.pkg));

      for (const file of res.files) {
        const path = Fs.join(written.absolute, file.path.slice(1));
        const bytes = await Deno.readFile(path);
        const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)).toHex();
        expect(`sha256-${digest}`).to.eql(file.checksum?.expected);
      }
    });

    it('pull locally → filter paths', async () => {
      const sample = await SAMPLE.fs('Jsr.Manifest.pull');
      expect(await sample.ls()).to.eql([]);

      const manifest = Manifest.create(SAMPLE.pkg, SAMPLE.def);
      const resA = await manifest.pull();
      const resB = await manifest.pull({ filter: (p) => p.endsWith('/pkg.ts') });

      expect(resA.files.length).to.eql(Object.keys(SAMPLE.def).length);
      expect(resB.files.length).to.eql(1);
      expect(resB.files[0].checksum?.received).to.eql(SAMPLE.def['/src/pkg.ts'].checksum);
    });

    it('error: checksum fail', async () => {
      const path = '/src/pkg.ts';
      const def = {
        ...SAMPLE.def,
        [path]: { ...SAMPLE.def[path], checksum: `sha256-${'0'.repeat(64)}` },
      };

      const manifest = Manifest.create(SAMPLE.pkg, def);
      const res = await manifest.pull();

      expect(res.ok).to.eql(false);
      expect(res.files.map((m) => m.status)).to.eql([200, 200, 412]);

      const failure = res.files.find((m) => m.status === 412);
      const error = failure?.error?.cause;
      expect(failure?.statusText).to.include('Pre-condition failed (checksum-mismatch)');
      expect(error?.message).to.include('412: Pre-condition failed (checksum-mismatch).');
    });
  });
});
