import { describe, expect, expectTypeOf, it, type t, Testing, WebFixture } from '../../../-test.ts';
import { Fetch } from '../mod.ts';
import { fetchOptions } from './u.fixture.ts';

const ORIGIN = 'https://example.test';
const URL = `${ORIGIN}/body`;
const WRONG = `sha256-${'0'.repeat(64)}`;

// Independent SHA-256 vectors over the literal UTF-8 bodies; only the last body ends in LF.
const COMPACT_OBJECT_SHA256 =
  'sha256-2bfd14f43d17fc7cea24e0917a8879b4b2f880b8baeec1b9d90fbaad655e71bd';
const JSON_BODIES = [
  ['1', 1, 'sha256-6b86b273ff34fce19d6b804eff5a3f5747ada4eaa22f1d49c01e52ddb7875b4b'],
  ['"1"', '1', 'sha256-391552c099c101b131feaf24c5795a6a15bc8ec82015424e0d2b4274a369a0bf'],
  ['{"n":1}', { n: 1 }, COMPACT_OBJECT_SHA256],
  [
    '{ "n": 1 }\n',
    { n: 1 },
    'sha256-731e805d3f95327de48047303dbe2e2d515e7175b04db47a0e01ffe5ff22bd88',
  ],
] as const;

const INVALID_JSON = 'sha256-021fb596db81e6d02bf3d2586ee3981fe519f275c0ac9ca76bbcf2ebb4097d96';

describe('Http.Fetch: body checksums', () => {
  it('exposes received as the sole checksum observation field', () => {
    const checksum: t.HttpFetch.ResponseChecksum = {
      valid: false,
      expected: WRONG,
      received: INVALID_JSON,
    };
    expectTypeOf(checksum).toEqualTypeOf<{
      readonly valid: boolean;
      readonly expected: t.StringHash;
      readonly received: t.StringHash;
    }>();
  });

  it('verifies the same exact body for JSON, text and Blob', async () => {
    for (const [body, value, digest] of JSON_BODIES) {
      await withBody(() => new Response(body), async (client) => {
        const options = { checksum: digest };
        const json = await client.json(URL, {}, options);
        const text = await client.text(URL, {}, options);
        const blob = await client.blob(URL, {}, options);
        for (const result of [json, text, blob]) {
          expect(result.ok).to.eql(true);
          expect(result.checksum).to.eql({ valid: true, expected: digest, received: digest });
        }
        expect(json.data).to.eql(value);
        expect(text.data).to.eql(body);
        if (!blob.ok) throw blob.error;
        const bytes = new Uint8Array(await blob.data.arrayBuffer());
        expect(bytes).to.eql(new TextEncoder().encode(body));
      });
    }
  });

  it('verifies bytes after the host Fetch decodes content encoding', async () => {
    const gzip = Uint8Array.fromHex('1f8b08000000000000ffab56ca53b232ac05007e3b4bd407000000');
    const server = Testing.Http.server(() =>
      new Response(gzip, { headers: { 'content-encoding': 'gzip' } })
    );
    try {
      using client = Fetch.make(fetchOptions([server.url.toURL().origin]));
      const digest = COMPACT_OBJECT_SHA256;
      const result = await client.json(server.url.raw, {}, { checksum: digest });
      expect(result.data).to.eql({ n: 1 });
      expect(result.checksum).to.eql({ valid: true, expected: digest, received: digest });
    } finally {
      await server.dispose();
    }
  });

  it('distinguishes bytes removed or replaced by text decoding', async () => {
    const vectors = [
      [
        [0xef, 0xbb, 0xbf, 0x31],
        '1',
        '5abdb6175f820f0ac3d8647fbb1f7a0bcc91757a782a8a145570944ca6a00c96',
      ],
      [[0xff], '\uFFFD', 'a8100ae6aa1940d0b663bb31cd466142ebbdbd5187131b92d93818987832eb89'],
      [[0xfe], '\uFFFD', 'aa687b58b0e73e2e383f8c500d75b591e188efe0168b3ffbcd3771caaa6dd4c7'],
    ] as const;
    for (const [bytes, text, hex] of vectors) {
      await withBody(() => new Response(new Uint8Array(bytes)), async (client) => {
        const digest = `sha256-${hex}`;
        const result = await client.text(URL, {}, { checksum: digest });
        expect(result.data).to.eql(text);
        expect(result.checksum).to.eql({ valid: true, expected: digest, received: digest });
      });
    }
  });

  it('rejects a digest mismatch before decoding malformed JSON', async () => {
    await withBody(() => new Response('{'), async (client) => {
      const progress: t.HttpFetch.ResponsePolicy.ProgressEvent[] = [];
      const mismatch = await client.json(URL, {}, {
        checksum: WRONG,
        onProgress: (event) => progress.push(event),
      });
      expect(mismatch.ok).to.eql(false);
      expect(mismatch.status).to.eql(412);
      expect(mismatch.data).to.eql(undefined);
      expect(mismatch.checksum).to.eql({ valid: false, expected: WRONG, received: INVALID_JSON });
      expect(mismatch.error?.policyFailure).to.eql(undefined);
      expect(mismatch.error?.cause?.message).to.include('does not match the expected checksum');
      expect(progress.at(-1)).to.include({ complete: true, loaded: 1 });

      const decodeFailure = await client.json(URL, {}, { checksum: INVALID_JSON });
      expect(decodeFailure.ok).to.eql(false);
      expect(decodeFailure.status).to.eql(520);
      expect(decodeFailure.data).to.eql(undefined);
      expect(decodeFailure.error?.cause?.message).to.include('decoding response');
    });
  });

  it('rejects malformed expectations without dispatch; omitted and undefined mean unchecked', async () => {
    let calls = 0;
    await withBody(() => {
      calls++;
      return new Response('1');
    }, async (client) => {
      const malformed = [
        '',
        'sha256-FAIL',
        `sha256-${'a'.repeat(63)}`,
        `${WRONG}0`,
        `sha256-${'A'.repeat(64)}`,
        `${WRONG}\n`,
        `sha1-${'0'.repeat(40)}`,
      ];
      for (const checksum of malformed) {
        const result = await client.text(URL, {}, { checksum });
        expect(result.ok).to.eql(false);
        expect(result.error?.policyFailure).to.eql('invalid-request');
        expect(result.data).to.eql(undefined);
        expect(result.checksum).to.eql(undefined);
      }
      expect(calls).to.eql(0);

      const omitted = await client.text(URL);
      const explicit = await client.text(URL, {}, { checksum: undefined });
      for (const result of [omitted, explicit]) {
        expect(result.data).to.eql('1');
        expect(result.checksum).to.eql(undefined);
      }
      expect(calls).to.eql(2);
    });
  });
});

async function withBody(
  respond: () => Response,
  run: (client: t.HttpFetch.Instance) => Promise<void>,
) {
  using _mock = WebFixture.Fetch.mock(() => Promise.resolve(respond()));
  using client = Fetch.make(fetchOptions([ORIGIN]));
  await run(client);
}
