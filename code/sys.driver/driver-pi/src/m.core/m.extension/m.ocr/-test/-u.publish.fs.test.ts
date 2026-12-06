import { describe, expect, it } from '../../../../-test.ts';
import { Fs } from '../common.ts';
import { Rooted } from '../tmpl/common.ts';
import { snapshotPdf } from '../tmpl/u.receipt.ts';
import { bundleContent, publishFile, publishTree } from '../tmpl/u.publish.fs.ts';

const cleanupError = Object.assign(new Error('private stage cleanup failed'), {
  name: 'FsRootedError' as const,
  operation: 'discard-stage' as const,
  kind: 'io-failure' as const,
  committed: false,
});

async function rejection(work: Promise<unknown>) {
  try {
    await work;
  } catch (error) {
    return String(error);
  }
  throw new Error('Expected publication to fail.');
}

// Inject the owner's terminal records, not a second filesystem implementation.
describe('PDF publication settlement', () => {
  it('accepts exactly 128 MiB of export content, not one byte more', () => {
    const content = bundleContent();
    const chunk = new Uint8Array(1024 * 1024);
    for (let i = 0; i < 128; i++) content.append(`entry-${i}`, chunk);
    expect(content.remaining).to.eql(0);
    expect(() => content.append('extra', chunk.subarray(0, 1))).to.throw('Aggregate PDF export');
    expect(content.entries.length).to.eql(128);
  });

  it('snapshots a 64 MiB source and rejects a file one byte larger', async () => {
    const root = (await Fs.makeTempDir()).absolute;
    const path = Fs.join(root, 'scan.pdf');
    const source = { ok: true, root, resolved: path, requested: path } as const;
    const limit = 64 * 1024 * 1024;
    const bytes = new Uint8Array(limit + 1);
    try {
      await Fs.write(path, bytes.subarray(0, limit), { throw: true });
      expect((await snapshotPdf(source, Date.now() + 30_000)).length).to.eql(limit);
      await Fs.write(path, bytes, { throw: true });
      expect(await rejection(snapshotPdf(source, Date.now() + 30_000))).to.include('source byte limit');
    } finally {
      await Fs.remove(root);
    }
  });

  it('cooperating writer wins before promotion; loser preserves winner bytes', async () => {
    const cwd = (await Fs.makeTempDir()).absolute;
    const name = 'scan.pdf.bundle';
    const until = new AbortController().signal;
    const deadline = Date.now() + 5000;
    try {
      const root = await Rooted.create({ root: cwd });
      const winner = new Uint8Array([7]);
      const promote: typeof root.Stage.promote = async (...args) => {
        await publishTree(cwd, name, [{ path: 'source.pdf', bytes: winner }], deadline, until);
        return await root.Stage.promote(...args);
      };
      const create = async () => ({ ...root, Stage: { ...root.Stage, promote } });
      const message = await rejection(publishTree(cwd, name, [], deadline, until, create));
      expect(message).to.include(`Bundle occupied: ${Fs.join(cwd, name)}; not replaced.`);
      expect(message).not.to.include('Cleanup needs attention');
      expect((await Fs.read(Fs.join(cwd, name, 'source.pdf'))).data).to.eql(winner);
    } finally {
      await Fs.remove(cwd);
    }
  });

  it('pre-link failure preserves destination, refusal and independent cleanup evidence', async () => {
    const cwd = (await Fs.makeTempDir()).absolute;
    try {
      const root = await Rooted.create({ root: cwd });
      const publish = async () => {
        throw Object.assign(new Error('temporary write failed'), {
          name: 'FsRootedError', operation: 'publish-file', kind: 'io-failure', committed: false,
          cleanupError,
        });
      };
      const create = async () => ({ ...root, File: { publish } });
      const path = Fs.join(cwd, 'page.png');
      const message = await rejection(publishFile(cwd, 'page.png', new Uint8Array(), undefined, create));
      expect(message).to.include(`Not published: ${path}. temporary write failed`);
      expect(message).to.include('Cleanup needs attention: private stage cleanup failed');
      expect(await Fs.exists(path)).to.eql(false);
    } finally {
      await Fs.remove(cwd);
    }
  });

  it('known publication and uncertain promotion both forbid blind discard', async () => {
    const cwd = (await Fs.makeTempDir()).absolute;
    try {
      const root = await Rooted.create({ root: cwd });
      let discards = 0;
      const discard = async () => { discards++; };
      for (const uncertain of [false, true]) {
        const promote: typeof root.Stage.promote = async (...args) => {
          if (uncertain) {
            throw Object.assign(new Error('promotion failed'), {
              name: 'FsRootedError', operation: 'promote-stage', kind: 'io-failure', committed: true,
              cleanupError,
            });
          }
          return { ...await root.Stage.promote(...args), cleanupError };
        };
        const create = async () => ({ ...root, Stage: { ...root.Stage, discard, promote } });
        const run = publishTree(cwd, 'scan.pdf.bundle', [], Date.now() + 5000, new AbortController().signal, create);
        if (uncertain) {
          expect(await rejection(run)).to.match(/Publication uncertain; inspect .*scan\.pdf\.bundle.*promotion failed.*Cleanup needs attention/s);
        } else {
          expect(await run).to.include('Cleanup needs attention: private stage cleanup failed');
          expect(await Fs.exists(Fs.join(cwd, 'scan.pdf.bundle/pages'))).to.eql(true);
        }
      }
      expect(discards).to.eql(0);
    } finally {
      await Fs.remove(cwd);
    }
  });
});
