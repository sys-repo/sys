import { beforeAll, describe, expect, expectError, it, slug } from '../../-test.ts';
import { Fs, type t, Time } from '../common.ts';
import { JsonFile } from '../mod.ts';

describe('JsonFile', () => {
  const root = '.tmp/test/m.JsonFile';
  beforeAll(async () => void (await Fs.remove(root)));

  type D = t.JsonFile.Doc & { msg?: string; count: number };

  it('API', async () => {
    const m = await import('@sys/fs/file');
    expect(m.JsonFile).to.equal(JsonFile);
  });

  describe('JsonFile.default()', () => {
    type Doc = t.JsonFile.Doc & { msg?: string; count: number };

    it('no-arg default returns fresh base doc', () => {
      const a = JsonFile.default();
      const b = JsonFile.default();

      expect(a).to.eql({ '.meta': { createdAt: 0 } });
      expect(b).to.eql({ '.meta': { createdAt: 0 } });

      // distinct objects
      expect(a).to.not.equal(b);
      expect(a['.meta']).to.not.equal(b['.meta']);
    });

    it('seeded default merges base meta', () => {
      const doc = JsonFile.default<Doc>({ count: 0 });

      expect(doc).to.eql({
        '.meta': { createdAt: 0 },
        count: 0,
      });
    });

    it('seeded default respects provided .meta values', () => {
      const seed: Doc = {
        '.meta': {
          createdAt: 123 as t.UnixTimestamp,
          modifiedAt: 456 as t.UnixTimestamp,
        },
        count: 1,
        msg: 'hello',
      };

      const doc = JsonFile.default<Doc>(seed);

      expect(doc.count).to.eql(1);
      expect(doc.msg).to.eql('hello');
      expect(doc['.meta'].createdAt).to.eql(123);
      expect(doc['.meta'].modifiedAt).to.eql(456);
    });

    it('seeded default does not share object references', () => {
      const seed: Doc = {
        '.meta': { createdAt: 789 as t.UnixTimestamp },
        count: 1,
      };

      const doc = JsonFile.default<Doc>(seed);

      expect(doc).to.not.equal(seed);
      expect(doc['.meta']).to.not.equal(seed['.meta']);
    });
  });

  describe('get', () => {
    it('gets a new file', async () => {
      const dir = Fs.join(root, slug());
      const pathA = Fs.join(dir, 'foo.json');
      const pathB = Fs.join(dir, 'bar.json');

      // NB: zero `createdAt` date is auto-updated by at creation by the tool.
      const initial: D = { '.meta': { createdAt: 0 }, count: 0 };
      JsonFile.default<D>({ count: 0 });

      const before = Time.now.timestamp;
      const a = await JsonFile.get<D>(pathA, initial);
      const b = await JsonFile.get<D>(pathB, initial);
      const after = Time.now.timestamp;

      expect(a.current['.meta'].createdAt).to.be.within(before, after);
      expect(b.current['.meta'].createdAt).to.be.within(before, after);

      expect(a.fs.path).to.eql(Fs.resolve(pathA));
      expect(b.fs.path).to.eql(Fs.resolve(pathB));

      // Different instances based on directory.
      expect(a).to.not.equal(b);
    });

    it('extend fields including .meta', async () => {
      type T = t.JsonFile.Doc & {
        '.meta': t.JsonFile.Doc['.meta'] & { tmp: number };
        foo: string;
      };

      const initial: T = { '.meta': { createdAt: 0, tmp: 123 }, foo: 'hello' };
      const path = Fs.join(root, slug(), 'foo.json');

      const before = Time.now.timestamp;
      const file = await JsonFile.get<T>(path, initial);
      const after = Time.now.timestamp;

      expect(file.current['.meta'].createdAt).to.be.within(before, after);

      expect(file.current['.meta'].tmp).to.eql(123);
      expect(file.current.foo).to.eql('hello');
    });

    it('reads from jsonc file', async () => {
      type T = t.JsonFile.Doc & { msg?: string };
      const dir = Fs.join(root, slug());
      const path = Fs.join(dir, 'foo.jsonc');

      await Fs.ensureDir(dir);
      await Fs.write(
        path,
        `{
          // comment
          "msg": "hello",
          ".meta": { "createdAt": 0 }
        }`,
      );

      const file = await JsonFile.get<T>(path, JsonFile.default<T>({ msg: '' }));
      expect(file.current.msg).to.eql('hello');
    });

    it('normalizes missing .meta on an initial seed', async () => {
      type T = t.JsonFile.Doc & { count: number };
      const path = Fs.join(root, slug(), 'missing-meta.seed.json');
      const before = Time.now.timestamp;

      const file = await JsonFile.get<T>(path, { count: 1 } as unknown as T);
      const after = Time.now.timestamp;

      expect(file.current.count).to.eql(1);
      expect(file.current['.meta'].createdAt).to.be.within(before, after);
    });

    it('normalizes missing .meta on an existing file', async () => {
      type T = t.JsonFile.Doc & { count: number };
      const dir = Fs.join(root, slug());
      const path = Fs.join(dir, 'missing-meta.existing.json');
      const before = Time.now.timestamp;

      await Fs.ensureDir(dir);
      await Fs.writeJson(path, { count: 2 });

      const file = await JsonFile.get<T>(path, JsonFile.default<T>({ count: 0 }));
      const after = Time.now.timestamp;

      expect(file.current.count).to.eql(2);
      expect(file.current['.meta'].createdAt).to.be.within(before, after);
    });
  });

  describe('save', () => {
    const initial: D = {
      '.meta': { createdAt: 0 },
      count: 0,
    };

    it('saves to file-system', async () => {
      const path = Fs.join(root, slug(), 'foo.json');
      const file = await JsonFile.get<D>(path, initial);
      expect(await Fs.exists(file.fs.path)).to.eql(false);

      file.change((d) => (d.count = 1234));

      await Time.wait(100); // NB: setup for test for modified date on save.

      const before = Time.now.timestamp;
      const res = await file.fs.save();
      const after = Time.now.timestamp;

      expect(res.error).to.eql(undefined);
      expect(await Fs.exists(file.fs.path)).to.eql(true);

      const json = (await Fs.readJson<D>(file.fs.path)).data!;
      expect(json['.meta'].modifiedAt).to.be.within(before, after);
      expect(json['.meta'].modifiedAt).to.not.eql(json['.meta'].createdAt);
      expect(json.count).to.eql(1234);
    });

    it('persists and preserves `.meta.createdAt` across saves and reloads', async () => {
      const path = Fs.join(root, slug(), 'foo-created-at.json');
      const first = await JsonFile.get<D>(path, initial);

      // Lazy write: no file on disk yet.
      expect(await Fs.exists(first.fs.path)).to.eql(false);

      const createdAt1 = first.current['.meta'].createdAt;
      expect(createdAt1).to.be.a('number');
      expect(createdAt1).to.not.eql(0);

      // First save writes the normalised createdAt to disk.
      await first.fs.save();
      expect(await Fs.exists(first.fs.path)).to.eql(true);

      const second = await JsonFile.get<D>(path, initial);
      const createdAt2 = second.current['.meta'].createdAt;
      expect(createdAt2).to.eql(createdAt1);

      // Mutate and save again.
      second.change((d) => (d.count = 999));
      await second.fs.save();

      const third = await JsonFile.get<D>(path, initial);
      const createdAt3 = third.current['.meta'].createdAt;
      expect(createdAt3).to.eql(createdAt1);
      expect(third.current.count).to.eql(999);
    });

    it('reads from file-system', async () => {
      const path = Fs.join(root, slug(), 'foo.json');
      const a = await JsonFile.get<D>(path, initial);
      expect(a.current.count).to.eql(0);

      a.change((d) => (d.count = 888));
      await a.fs.save();

      const b = await JsonFile.get<D>(path, initial);
      expect(b.current.count).to.eql(888); // NB: loaded from saved file
    });

    it('pending: new file starts dirty, clears on save, reload starts clean, change marks dirty', async () => {
      const path = Fs.join(root, slug(), 'foo.save-pending.json');

      // 1. Brand-new file: no file on disk yet → unsaved state is "dirty".
      const first = await JsonFile.get<D>(path, initial);
      expect(await Fs.exists(first.fs.path)).to.eql(false);
      expect(first.fs.pending).to.eql(true);

      // 2. First save writes to disk and clears the pending flag.
      await first.fs.save();
      expect(await Fs.exists(first.fs.path)).to.eql(true);
      expect(first.fs.pending).to.eql(false);

      // 3. Reload from disk → clean (in-memory matches on-disk).
      const second = await JsonFile.get<D>(path, initial);
      expect(second.fs.pending).to.eql(false);

      // 4. Any change after reload marks the file as dirty again.
      second.change((d) => (d.count += 1));
      expect(second.fs.pending).to.eql(true);
    });

    it('non-data value → failed touch or pending save; correction → durable clean file', async () => {
      const path = Fs.join(root, slug(), 'invalid.json');
      const seed = { '.meta': { createdAt: 1 }, count: Infinity };
      const touch = () => JsonFile.get(path, seed, { touch: true });
      await expectError(touch, 'Failed to touch JSON file');
      expect(await Fs.exists(path)).to.eql(false);
      const file = await JsonFile.get<D>(path, seed);
      expect((await file.fs.save()).error).to.exist;
      expect(file.fs.pending).to.eql(true);
      expect(Object.hasOwn(file.current['.meta'], 'modifiedAt')).to.eql(false);
      file.change((d) => d.count = 42);
      expect((await file.fs.save()).error).to.eql(undefined);
      expect(file.fs.pending).to.eql(false);
      expect((await Fs.readJson<D>(path)).data?.count).to.eql(42);
    });

    it('touch: materialises a new file and starts clean (pending = false)', async () => {
      const path = Fs.join(root, slug(), 'foo.touch.json');

      // Brand-new file with touch → should be written immediately and start clean.
      const first = await JsonFile.get<D>(path, initial, { touch: true });

      expect(await Fs.exists(first.fs.path)).to.eql(true);
      expect(first.fs.pending).to.eql(false);

      const json = (await Fs.readJson<D>(first.fs.path)).data!;
      expect(json['.meta'].createdAt).to.be.a('number');
      expect(json['.meta'].modifiedAt).to.be.a('number');

      // Reload: still clean, same meta values.
      const second = await JsonFile.get<D>(path, initial);
      expect(second.fs.pending).to.eql(false);
      expect(second.current['.meta'].createdAt).to.eql(json['.meta'].createdAt);
      expect(second.current['.meta'].modifiedAt).to.eql(json['.meta'].modifiedAt);
    });

    describe('error: corrupt file', () => {
      it('error: failed to read file (corrupt)', async () => {
        const path = Fs.join(root, slug(), 'foo.json');

        const a = await JsonFile.get<D>(path, initial);
        await a.fs.save();

        // Setup an initially corrupt seed file.
        const invalid = ',{not}json,💥';
        await Fs.write(path, invalid);

        let threwError = false;
        try {
          await JsonFile.get<D>(path, initial);
        } catch (error: any) {
          threwError = true;
          expect(error.name).to.eql('SyntaxError');
          expect(error.message).to.include('Unexpected token');
          expect(error.message).to.include(invalid);
        }
        expect(threwError).to.be.true;
      });

      it('does not update `.meta.modifiedAt` on save error', async () => {
        const dir = Fs.join(root, slug());
        const path = Fs.join(dir, 'foo.json');

        const file = await JsonFile.get<D>(path, initial);

        // First save: should succeed and set modifiedAt.
        await file.fs.save();
        const before = file.current['.meta'].modifiedAt;
        expect(before).to.be.a('number');

        // Break the path so subsequent save fails:
        // 1. Remove the file.
        await Fs.remove(path);
        // 2. Create a directory with the same name as the file.
        await Fs.ensureDir(path);

        // Second save: should error.
        const res = await file.fs.save();
        expect(res.error).to.not.eql(undefined);

        // Ensure modifiedAt was reverted to the previous value.
        const after = file.current['.meta'].modifiedAt;
        expect(after).to.eql(before);
      });
    });
  });
});
