import { describe, expect, Fs, it, Num, Rx, SAMPLE } from '../../-test.ts';
import { Manifest } from './mod.ts';

const origin = 'https://jsr.io';
const { pkg } = SAMPLE;
const base = `${origin}/@sys/std/0.0.42`;
const recordedPath = '/src/m.Path/mod.ts';
// Historical source bytes matching the size and checksum already recorded in SAMPLE.def.
const recorded = new TextEncoder().encode(`/**
 * @module
 * Helpers for working with paths to "resources" (eg. files, URLs, etc).
 */
import { Path } from './m.Path.ts';

export { ObjectPath } from '../m.ObjectPath/mod.ts';
export { Format } from './u.Format.ts';
export { Path };

export default Path;
`);

const vectors = {
  '/bom.txt': new Uint8Array([0xef, 0xbb, 0xbf, 0x61]),
  '/empty.txt': new Uint8Array(0),
  '/invalid.txt': new Uint8Array([0x61, 0xff, 0x62]),
  [recordedPath]: recorded,
} as const;

const output = '@sys/std@0.0.42';

describe('Jsr.Manifest.pull', () => {
  it('writes the same verified bytes it returns, including BOM, invalid UTF-8 and empty bodies', async () => {
    const { dir } = await SAMPLE.fs('Manifest.pull.exact');
    const bodies = new Map(Object.entries(vectors));
    const metadata = new Map<string, Awaited<ReturnType<typeof entryFor>>>();
    for (const [path, bytes] of bodies) {
      metadata.set(path, path === recordedPath ? SAMPLE.def[recordedPath] : await entryFor(bytes));
    }
    const seen: string[] = [];
    const result = await withFetch((url) => {
      seen.push(url);
      if (url === `${base}_meta.json`) {
        return Response.json({
          manifest: Object.fromEntries([
            ...metadata,
            ['/not-selected.txt', SAMPLE.def[recordedPath]],
          ]),
        });
      }
      // The terminal URL is transport evidence, not the selected output name.
      if (url === `${base}/bom.txt`) return Response.redirect(`${base}/alternate.txt`, 302);
      const path = url === `${base}/alternate.txt` ? '/bom.txt' : url.slice(base.length);
      const bytes = bodies.get(path);
      return bytes ? new Response(bytes) : new Response(null, { status: 404 });
    }, async () => {
      const fetched = await Manifest.fetch(pkg.name, pkg.version);
      if (fetched.error) throw fetched.error;
      return await fetched.manifest.pull({ write: dir, filter: (path) => bodies.has(path) });
    });

    expect(result.ok).to.eql(true);
    expect(result.error).to.eql(undefined);
    expect(result.written).to.eql({
      absolute: Fs.join(dir, output),
      relative: output,
      total: { files: 4 },
    });
    expect(result.files.map((file) => file.path)).to.eql([...bodies.keys()].sort());
    expect(seen.sort()).to.eql([
      `${base}_meta.json`,
      ...[...bodies.keys(), '/alternate.txt'].map((path) => `${base}${path}`),
    ].sort());
    for (const file of result.files) {
      if (!file.ok) throw file.error;
      const expected = metadata.get(file.path);
      const bytes = await Deno.readFile(`${dir}/${output}${file.path}`);
      expect(bytes).to.eql(bodies.get(file.path));
      expect(await entryFor(bytes)).to.eql(expected);
      expect(new Uint8Array(await file.data.arrayBuffer())).to.eql(bytes);
    }
    expect(await names(`${dir}/${output}`)).to.eql(['bom.txt', 'empty.txt', 'invalid.txt', 'src']);
  });

  it('rejects missing or malformed metadata before fetching and writes neither digest nor size mismatches', async () => {
    const { dir } = await SAMPLE.fs('Manifest.pull.metadata');
    const body = new Uint8Array([0x61]);
    const expected = await entryFor(body);
    const def = {
      '/empty-checksum.txt': { ...expected, checksum: '' },
      '/fractional-size.txt': { ...expected, size: 0.5 },
      '/large-size.txt': { ...expected, size: Number.MAX_SAFE_INTEGER + 1 },
      '/missing-checksum.txt': { size: body.length },
      '/missing-entry.txt': null,
      '/missing-size.txt': { checksum: expected.checksum },
      '/negative-size.txt': { ...expected, size: -1 },
      '/noncanonical-checksum.txt': { ...expected, checksum: `${expected.checksum}\n` },
      '/ok.txt': expected,
      '/wrong-digest.txt': { ...expected, checksum: `sha256-${'0'.repeat(64)}` },
      '/wrong-size.txt': { ...expected, size: body.length + 1 },
    };
    const seen: string[] = [];
    const result = await withFetch((url) => {
      seen.push(url);
      return url === `${base}_meta.json` ? Response.json({ manifest: def }) : new Response(body);
    }, async () => {
      const fetched = await Manifest.fetch(pkg.name, pkg.version);
      if (fetched.error) throw fetched.error;
      return await fetched.manifest.pull(dir);
    });

    expect(seen.sort()).to.eql([
      `${base}/ok.txt`,
      `${base}/wrong-digest.txt`,
      `${base}/wrong-size.txt`,
      `${base}_meta.json`,
    ]);
    expect(result.ok).to.eql(false);
    expect(result.error).to.not.eql(undefined);
    expect(result.files.map((file) => file.path)).to.eql(Object.keys(def).sort());
    expect(result.files.filter((file) => file.ok).map((file) => file.path)).to.eql(['/ok.txt']);
    const digestFailure = result.files.find((file) => file.path === '/wrong-digest.txt');
    const sizeFailure = result.files.find((file) => file.path === '/wrong-size.txt');
    expect(digestFailure?.status).to.eql(412);
    expect(digestFailure?.checksum?.received).to.eql(expected.checksum);
    expect(sizeFailure?.error?.message).to.include('size mismatch (expected 2, received 1)');
    for (const file of result.files.filter((file) => !file.ok)) {
      expect(file.error).to.not.eql(undefined);
      expect(file.data).to.eql(undefined);
    }
    expect(result.written?.total.files).to.eql(1);
    expect(await names(`${dir}/${output}`)).to.eql(['ok.txt']);
  });

  it('keeps the selected name on disk and rejects noncanonical manifest paths', async () => {
    const { dir } = await SAMPLE.fs('Manifest.pull.paths');
    const bytes = new Uint8Array([0x61]);
    const entry = await entryFor(bytes);
    const literal = '/two words.txt';
    const noncanonical = '/notes//alias.txt';
    const manifest = Manifest.create(pkg, { [literal]: entry, [noncanonical]: entry });
    const seen: string[] = [];
    const result = await withFetch((url) => {
      seen.push(url);
      return new Response(bytes);
    }, () => manifest.pull(dir));

    expect(seen).to.eql([`${base}/two%20words.txt`]);
    expect(result.ok).to.eql(false);
    expect(result.files.map((file) => [file.path, file.ok])).to.eql([
      [noncanonical, false],
      [literal, true],
    ]);
    expect(result.written?.total.files).to.eql(1);
    expect(await names(`${dir}/${output}`)).to.eql(['two words.txt']);
    expect(await Deno.readFile(`${dir}/${output}${literal}`)).to.eql(bytes);
  });

  it('refuses non-regular targets before writing and counts only successful writes', async () => {
    const { dir } = await SAMPLE.fs('Manifest.pull.write-failure');
    const bytes = new Uint8Array([0x61, 0x62]);
    const entry = await entryFor(bytes);
    const manifest = Manifest.create(pkg, { '/a.txt': entry, '/b.txt': entry, '/c.txt': entry });
    const nonRegular = Fs.join(dir, output, 'a.txt');
    const failing = Fs.join(dir, output, 'b.txt');
    const delivered = Fs.join(dir, output, 'c.txt');
    await Deno.mkdir(nonRegular, { recursive: true });

    const attempted: Array<string | URL> = [];
    const writeFile = Deno.writeFile;
    Deno.writeFile = (path, data, options) => {
      attempted.push(path);
      // Simulate a successful write that retains no data, without using a real device.
      if (path === nonRegular) return Promise.resolve();
      if (path === failing) return Promise.reject(new Error('fixture write failed'));
      return writeFile(path, data, options);
    };
    try {
      const result = await withFetch(() => new Response(bytes), () => manifest.pull(dir));

      expect(attempted).to.eql([failing, delivered]);
      expect(result.files.map((file) => file.ok)).to.eql([true, true, true]);
      expect(result.ok).to.eql(false);
      expect(result.error?.errors?.[0]?.message).to.include('not a regular file: /a.txt');
      expect(result.error?.errors?.[1]?.message).to.include('/b.txt');
      expect(result.written?.total.files).to.eql(1);
      expect((await Deno.stat(nonRegular)).isDirectory).to.eql(true);
      expect(await names(Fs.join(dir, output))).to.eql(['a.txt', 'c.txt']);
      expect(await Deno.readFile(delivered)).to.eql(bytes);
    } finally {
      Deno.writeFile = writeFile;
    }
  });

  it('keeps the selected members and result order when a caller tries to change paths', async () => {
    const bytes = new Uint8Array([0x61]);
    const entry = await entryFor(bytes);
    const manifest = Manifest.create(pkg, { '/z.txt': entry, '/a.txt': entry });
    const paths = manifest.paths;
    Reflect.set(paths, 0, '/z.txt');
    const seen: string[] = [];

    const result = await withFetch((url) => {
      seen.push(url);
      return new Response(bytes);
    }, () => manifest.pull());

    expect(seen.sort()).to.eql([`${base}/a.txt`, `${base}/z.txt`]);
    expect(result.ok).to.eql(true);
    expect(result.files.map((file) => file.path)).to.eql(['/a.txt', '/z.txt']);
    expect(manifest.paths).to.equal(paths);
    expect(paths).to.eql(['/a.txt', '/z.txt']);
  });

  it('preserves the first output when case aliases on the destination filesystem', async () => {
    const { dir } = await SAMPLE.fs('Manifest.pull.case');
    const destination = Fs.join(dir, output);
    const upper = new Uint8Array([0x41]);
    const lower = new Uint8Array([0x61]);
    const manifest = Manifest.create(pkg, {
      '/A.txt': await entryFor(upper),
      '/a.txt': await entryFor(lower),
    });

    const result = await withFetch(
      (url) => new Response(url === `${base}/A.txt` ? upper : lower),
      () => manifest.pull(dir),
    );

    // Probe the same directory independently, after pulling into the empty destination.
    await Deno.mkdir(Fs.join(destination, 'case-probe'));
    const aliases = await Fs.exists(Fs.join(destination, 'CASE-PROBE'));
    expect(await Deno.readFile(Fs.join(destination, 'A.txt'))).to.eql(upper);
    expect(result.files.map((file) => file.ok)).to.eql([true, true]);
    expect(result.ok).to.eql(!aliases);
    expect(result.written?.total.files).to.eql(aliases ? 1 : 2);
    if (aliases) {
      const comparable = hasIdentity(await Deno.stat(Fs.join(destination, 'A.txt'))) &&
        hasIdentity(await Deno.stat(Fs.join(destination, 'a.txt')));
      const reason = comparable
        ? 'aliases an earlier write: /a.txt → /A.txt'
        : 'Cannot distinguish JSR manifest output from earlier writes: /a.txt';
      expect(result.error?.message).to.include(reason);
    } else {
      expect(await Deno.readFile(Fs.join(destination, 'a.txt'))).to.eql(lower);
    }
  });

  it('refuses a hard-link alias and overwrites a distinct file only with comparable identities', async () => {
    const { dir } = await SAMPLE.fs('Manifest.pull.hard-link');
    const destination = Fs.join(dir, output);
    const first = Fs.join(destination, 'a-first.txt');
    const alias = Fs.join(destination, 'b-alias.txt');
    const last = Fs.join(destination, 'c-last.txt');
    const before = new Uint8Array([0x00]);
    const kept = new Uint8Array([0x61]);
    const refused = new Uint8Array([0x62]);
    const manifest = Manifest.create(pkg, {
      '/a-first.txt': await entryFor(kept),
      '/b-alias.txt': await entryFor(refused),
      '/c-last.txt': await entryFor(kept),
    });
    await Fs.ensureDir(destination);
    await Deno.writeFile(first, before);
    await Deno.writeFile(last, before);
    try {
      await Deno.link(first, alias);
    } catch (error) {
      if (error instanceof Deno.errors.NotSupported) return;
      throw error;
    }
    const firstHasIdentity = hasIdentity(await Deno.stat(first));
    const confirmsAlias = firstHasIdentity && hasIdentity(await Deno.stat(alias));
    const canOverwriteLast = firstHasIdentity && hasIdentity(await Deno.stat(last));

    const result = await withFetch(
      (url) => new Response(url.endsWith('/b-alias.txt') ? refused : kept),
      () => manifest.pull(dir),
    );

    expect(result.files.map((file) => file.ok)).to.eql([true, true, true]);
    expect(result.ok).to.eql(false);
    const reason = confirmsAlias
      ? 'aliases an earlier write: /b-alias.txt → /a-first.txt'
      : 'Cannot distinguish JSR manifest output from earlier writes: /b-alias.txt';
    expect(result.error?.message).to.include(reason);
    expect(result.written?.total.files).to.eql(canOverwriteLast ? 2 : 1);
    expect(await Deno.readFile(first)).to.eql(kept);
    expect(await Deno.readFile(alias)).to.eql(kept);
    expect(await Deno.readFile(last)).to.eql(canOverwriteLast ? kept : before);
  });

  for (const missing of ['first', 'second'] as const) {
    it(`refuses a later overwrite when the ${missing} target has no identity`, async () => {
      const { dir } = await SAMPLE.fs(`Manifest.pull.identity-${missing}`);
      const destination = Fs.join(dir, output);
      const first = Fs.join(destination, 'a.txt');
      const second = Fs.join(destination, 'b.txt');
      const newFile = Fs.join(destination, 'c.txt');
      const before = new Uint8Array([0x00]);
      const bytes = new Uint8Array([0x61]);
      const entry = await entryFor(bytes);
      const manifest = Manifest.create(pkg, { '/a.txt': entry, '/b.txt': entry, '/c.txt': entry });
      await Fs.ensureDir(destination);
      await Deno.writeFile(first, before);
      await Deno.writeFile(second, before);

      const stat = Deno.stat;
      Deno.stat = async (path) => {
        const info = await stat(path);
        // Keep the real file kind and supply identity evidence independent of the host.
        if (path === first) return { ...info, dev: 1, ino: missing === 'first' ? null : 1 };
        if (path === second) return { ...info, dev: 1, ino: missing === 'second' ? null : 2 };
        return info;
      };
      let result;
      try {
        result = await withFetch(() => new Response(bytes), () => manifest.pull(dir));
      } finally {
        Deno.stat = stat;
      }

      expect(result.files.map((file) => file.ok)).to.eql([true, true, true]);
      expect(result.ok).to.eql(false);
      expect(result.error?.message).to.include(
        'Cannot distinguish JSR manifest output from earlier writes: /b.txt',
      );
      expect(result.written?.total.files).to.eql(2);
      expect(await Deno.readFile(first)).to.eql(bytes);
      expect(await Deno.readFile(second)).to.eql(before);
      expect(await Deno.readFile(newFile)).to.eql(bytes);
    });
  }

  it('rejects either spelling of an empty destination without dispatching', async () => {
    const manifest = Manifest.create(pkg, { [recordedPath]: SAMPLE.def[recordedPath] });
    const seen: string[] = [];
    await withFetch((url) => {
      seen.push(url);
      return new Response(recorded);
    }, async () => {
      const rejected = [await manifest.pull(''), await manifest.pull({ write: '' })];
      expect(seen).to.eql([]);
      for (const result of rejected) {
        expect(result.ok).to.eql(false);
        expect(result.error?.message).to.include('write directory must not be empty');
        expect(result.files).to.eql([]);
        expect(result.written).to.eql(undefined);
      }

      const memory = await manifest.pull({});
      expect(seen).to.eql([`${base}${recordedPath}`]);
      expect(memory.ok).to.eql(true);
      expect(memory.files.map((file) => file.ok)).to.eql([true]);
      expect(memory.written).to.eql(undefined);
    });
  });

  it('latches a hot cancellation during selection and releases the subscription', async () => {
    const { dir } = await SAMPLE.fs('Manifest.pull.cancelled-in-filter');
    const manifest = Manifest.create(pkg, { [recordedPath]: SAMPLE.def[recordedPath] });
    const stop = Rx.subject<void>();
    let observedDuringSelection = false;
    const seen: string[] = [];
    const result = await withFetch((url) => {
      seen.push(url);
      return new Response(recorded);
    }, () =>
      manifest.pull({
        write: dir,
        until: stop,
        filter() {
          observedDuringSelection = stop.observed;
          stop.next();
          return true;
        },
      }));

    expect(seen).to.eql([]);
    expect(result.ok).to.eql(false);
    expect(result.files.map((file) => [file.path, file.ok, file.status])).to.eql([
      [recordedPath, false, 499],
    ]);
    expect(result.written?.total.files).to.eql(0);
    expect(await names(dir)).to.eql([]);
    expect(observedDuringSelection).to.eql(true);
    expect(stop.observed).to.eql(false);
  });

  it('releases the cancellation subscription after an ordinary acquisition', async () => {
    const manifest = Manifest.create(pkg, { [recordedPath]: SAMPLE.def[recordedPath] });
    const stop = Rx.subject<void>();
    let observedDuringFetch = false;
    const result = await withFetch(() => {
      observedDuringFetch = stop.observed;
      return new Response(recorded);
    }, () => manifest.pull({ until: stop }));

    expect(result.ok).to.eql(true);
    expect(result.written).to.eql(undefined);
    expect(observedDuringFetch).to.eql(true);
    expect(stop.observed).to.eql(false);
  });

  it('does not dispatch or write when the supplied signal is already aborted', async () => {
    const { dir } = await SAMPLE.fs('Manifest.pull.cancelled');
    const manifest = Manifest.create(pkg, { [recordedPath]: SAMPLE.def[recordedPath] });
    const seen: string[] = [];
    const result = await withFetch((url) => {
      seen.push(url);
      return new Response(recorded);
    }, () => manifest.pull({ write: dir, until: AbortSignal.abort() }));

    expect(seen).to.eql([]);
    expect(result.ok).to.eql(false);
    expect(result.files[0]?.status).to.eql(499);
    expect(result.written?.total.files).to.eql(0);
    expect(await names(dir)).to.eql([]);
  });
});

/** Whether this filesystem reports comparable device and inode numbers for the fixture. */
function hasIdentity({ dev, ino }: Deno.FileInfo): boolean {
  return Num.Is.safeInt(dev) && dev >= 0 && Num.Is.safeInt(ino) && ino > 0;
}

/** Independent expected size and digest of the fixture or reopened file. */
async function entryFor(bytes: Uint8Array<ArrayBuffer>) {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)).toHex();
  return { size: bytes.byteLength, checksum: `sha256-${digest}` };
}

async function names(dir: string) {
  const result: string[] = [];
  for await (const entry of Deno.readDir(dir)) result.push(entry.name);
  return result.sort();
}

async function withFetch<T>(respond: (url: string) => Response, run: () => Promise<T>): Promise<T> {
  const original = globalThis.fetch;
  globalThis.fetch = (input) => Promise.resolve(respond(String(input)));
  try {
    return await run();
  } finally {
    globalThis.fetch = original;
  }
}
