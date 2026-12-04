import { describe, expect, it } from '../../../../-test.ts';
import { Err, Fs, Hash, Json, Pkg } from '../../common.ts';
import { withTmpDir } from '../../../-test/u.fixture.ts';
import { R2Provider } from '../mod.ts';
import {
  type Event,
  filesHandle,
  loadStagedDist,
  r2Target,
  type Remove,
  stageDist,
  type Write,
} from './u.fixture.ts';

describe('R2 Provider: staged publication bytes', () => {
  it('same-size asset change after writes begin → no bad upload, manifest, or pruning', async () => {
    await withTmpDir(async (cwd) => {
      const path = 'z.bin';
      // Eight assets fill the write slots. The first write replaces z.bin before its slot opens.
      const stagingDir = await stageDist(cwd, {
        a: 'a',
        b: 'b',
        c: 'c',
        d: 'd',
        e: 'e',
        f: 'f',
        g: 'g',
        h: 'h',
        [path]: new Uint8Array([0, 1, 2, 3]),
      });
      const events: Event[] = [];
      const removes: Remove[] = [];
      let replacement: ReturnType<typeof Fs.write> | undefined;
      async function replaceQueuedAsset() {
        replacement ??= Fs.write(Fs.join(stagingDir, path), new Uint8Array([0, 1, 2, 4]), {
          throw: true,
        });
        await replacement;
      }

      const result = await R2Provider.push({
        cwd,
        target: r2Target(cwd, stagingDir),
        createFiles: () =>
          filesHandle({
            events,
            writes: [],
            removes,
            entries: [{ kind: 'file', path: 'stale.txt' }],
            writeDelay: replaceQueuedAsset,
          }),
      });

      expect(events.some((event) => event.startsWith('write:'))).to.eql(true);
      expect(events).not.to.include(`write:${path}`);
      expect(events).not.to.include('write:dist.json');
      expect(events).not.to.include('list');
      expect(removes).to.eql([]);
      if (result.ok) throw new Error('Expected publication refusal.');
      expect(Err.summary(result.error)).to.include(`Staged deploy file checksum mismatch: ${path}`);
    });
  });

  it('matching SHA-256 with a false byte count → force still refuses the asset', async () => {
    await withTmpDir(async (cwd) => {
      const path = 'asset.bin';
      const stagingDir = await stageDist(cwd, { [path]: 'abc' });
      const dist = await loadStagedDist(stagingDir);
      const sha256OfAbc = 'sha256-ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';
      const parts = { [path]: `${sha256OfAbc}:size=4` };
      const hash = { ...dist.hash, parts, digest: Hash.sha256(Pkg.Dist.Content.encode(parts)) };
      await Fs.write(Fs.join(stagingDir, 'dist.json'), Json.stringify({ ...dist, hash }, 2), {
        throw: true,
      });
      const events: Event[] = [];
      const result = await R2Provider.push({
        cwd,
        target: r2Target(cwd, stagingDir),
        force: true,
        createFiles: () => filesHandle({ events, writes: [] }),
      });

      expect(events).to.eql([]);
      if (result.ok) throw new Error('Expected publication refusal.');
      expect(Err.summary(result.error)).to.include(`Staged deploy file size mismatch: ${path}`);
    });
  });

  it('binary and empty assets → exact sink bytes followed by the retained manifest', async () => {
    await withTmpDir(async (cwd) => {
      const binary = [0xef, 0xbb, 0xbf, 0xff, 0x00];
      const stagingDir = await stageDist(cwd, {
        'binary.bin': new Uint8Array(binary),
        'empty.bin': new Uint8Array(0),
      });
      const manifestPath = Fs.join(stagingDir, 'dist.json');
      const read = await Fs.readText(manifestPath);
      if (!read.ok || read.data === undefined) throw new Error('Missing fixture manifest.');
      const selected = new TextEncoder().encode(` ${read.data}`);
      const replacement = `\n${read.data}`;
      await Fs.write(manifestPath, selected, { throw: true });
      const writes: Write[] = [];
      let replaced: ReturnType<typeof Fs.write> | undefined;

      const result = await R2Provider.push({
        cwd,
        target: r2Target(cwd, stagingDir),
        createFiles: () =>
          filesHandle({
            writes,
            async writeDelay(path) {
              if (path === 'dist.json') return;
              // Same inventory, different document. The sink must get the selected document.
              replaced ??= Fs.write(manifestPath, replacement, { throw: true });
              await replaced;
            },
          }),
      });

      if (!result.ok) throw result.error;
      expect((await Fs.readText(manifestPath)).data).to.eql(replacement);
      expect(writes).to.have.length(3);
      const manifest = writes.at(-1);
      if (manifest?.path !== 'dist.json') throw new Error('Expected dist.json as the last write.');
      expect(manifest.bytes).to.eql([...selected]);
      const parsed = Json.safeParse<unknown>(
        new TextDecoder().decode(Uint8Array.from(manifest.bytes)),
      );
      if (!parsed.ok || !Pkg.Is.dist(parsed.data)) throw new Error('Invalid uploaded manifest.');
      const { hash } = parsed.data;
      for (const [path, bytes] of [['binary.bin', binary], ['empty.bin', []]] as const) {
        const written = writes.find((write) => write.path === path);
        if (!written) throw new Error(`Missing write: ${path}`);
        expect(written.bytes).to.eql(bytes);
        const digest = await sha256OfBytes(Uint8Array.from(written.bytes));
        expect(hash.parts[path]).to.eql(`${digest}:size=${written.bytes.length}`);
      }
    });
  });
});

async function sha256OfBytes(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return `sha256-${new Uint8Array(digest).toHex()}`;
}
