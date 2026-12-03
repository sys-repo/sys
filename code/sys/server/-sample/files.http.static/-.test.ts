import { Pinned } from '@sys/fs/pkg/dist/verify';
import { describe, expect, it } from '../../src/-test.ts';
import { SampleFiles } from './-config.ts';
import { Fetch, Files, FilesStatic, Fs, HttpStatic, Json, Pkg, type t } from './common.ts';

// The inventory identifies the assets; the separate WebCrypto checksum identifies the literal
// checked-in dist.json, including its final LF. Neither comes from the served response.
const pin: t.DistPin = {
  scheme: 'sys.dist/v2',
  digest: 'sha256-f26cadc8aaac031a3d4fb44b2c5dbabd21dd415fa934f7a558b1555c6e72792d',
};
const manifestChecksum = 'sha256-4091c76ae509a3c0050047886908cf63a6d383ad9a6855cd6b530b1fe84f0455';
const manifestBytes = 763;

describe('sample:files:http:static', () => {
  it('serves dist.json and reconstructs static Files content refs over plain HTTP', async () => {
    const observation = await Pinned.verify({
      dir: await Fs.realPath(SampleFiles.root),
      pin,
      limits: { manifestBytes: 4096, entries: 10, fileBytes: 1024, totalBytes: 4096 },
    });
    if (observation.kind !== 'verified') throw new Error(`Expected verified: ${observation.kind}`);
    expect(observation.evidence.manifestBytes).to.eql(manifestBytes);
    expect(observation.evidence.manifestChecksum).to.eql(manifestChecksum);
    const server = await HttpStatic.start({
      dir: SampleFiles.root,
      hostname: '127.0.0.1',
      port: 0,
      silent: true,
      name: SampleFiles.name,
      info: { dist: SampleFiles.paths.dist },
    });

    let files: t.Files.Client.Local | undefined;
    try {
      const origin = server.origin as t.StringUrl;
      const dist = await fetchDistDocument(origin);
      const backing = FilesStatic.fromDist({
        dist: dist.hash,
        buildTime: dist.build.time,
        baseUrl: origin,
        policy: SampleFiles.policy,
      });

      files = Files.Client.local(backing);
      await assertManifest(files, dist);
      await assertReadRefResolvesAsset(files, origin);
    } finally {
      files?.dispose('test.cleanup');
      await server.close('test.cleanup');
      await server.finished;
    }
  });
});

/**
 * Helpers:
 */
async function fetchDistDocument(origin: t.StringUrl): Promise<t.DistPkg> {
  const url = `${origin}/dist.json` as t.StringUrl;
  const fetch = Fetch.make({
    policy: {
      maxBytes: manifestBytes,
      timeout: 1_000,
      maxRedirects: 0,
      progressInterval: 100,
      sourceOrigins: [origin],
      credentialOrigins: [],
    },
  });

  try {
    const fetched = await fetch.blob(url, undefined, {
      checksum: manifestChecksum,
    });
    expect(fetched.ok).to.eql(true);
    expect(fetched.status).to.eql(200);
    if (!fetched.ok) throw fetched.error;
    expect(fetched.requestedUrl).to.eql(url);
    expect(fetched.finalUrl).to.eql(url);
    expect(fetched.checksum?.valid).to.eql(true);
    // Check the Blob delivered to the caller, not just Fetch's checksum of the acquired bytes.
    const bytes = await fetched.data.arrayBuffer();
    expect(bytes.byteLength).to.eql(manifestBytes);
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    expect(`sha256-${new Uint8Array(digest).toHex()}`).to.eql(manifestChecksum);

    const value = Json.parse<unknown>(new TextDecoder().decode(bytes));
    if (!Pkg.Is.dist(value)) throw new Error('Expected canonical dist.json.');
    return value;
  } finally {
    fetch.dispose('test.cleanup');
  }
}

async function assertManifest(files: t.Files.Client.Local, dist: t.DistPkg) {
  const manifest = await files.cmd.send(Files.Cmd.Name.manifest, { contentRefs: true });
  expect(manifest['.meta'].version).to.eql('sys.files.manifest:v1');
  expect(manifest['.meta'].dist?.build.time).to.eql(dist.build.time);
  expect(manifest.entries.map((entry) => entry.path)).to.eql([
    'docs',
    'docs/README.md',
    'hello.json',
    'hello.txt',
  ]);
  expect(manifest.contentRefs?.map((ref) => ref.path)).to.eql([
    'docs/README.md',
    'hello.json',
    'hello.txt',
  ]);
}

async function assertReadRefResolvesAsset(files: t.Files.Client.Local, origin: t.StringUrl) {
  const read = await files.cmd.send(Files.Cmd.Name.read, { path: SampleFiles.paths.readme });
  expect(read.kind).to.eql('ref');
  if (read.kind !== 'ref') throw new Error('Expected static Files read to return a ref.');

  const ref = read.contentRef;
  expect(ref.kind).to.eql('url');
  if (ref.kind !== 'url') throw new Error('Expected static Files ref to be a URL.');
  expect(ref.url).to.eql(`${origin}/docs/README.md`);

  const text = await Files.ContentRef.text(ref);
  expect(text).to.contain('Files static sample');
}
