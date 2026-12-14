import { describe, expect, it } from '../../../../-test.ts';
import { SlugBundleTransform } from '../../mod.ts';
import { Json, Str, type t } from '../common.ts';

const docid = 'crdt:media-sequence';

describe('SlugBundle.Transform.derive', () => {
  it('input without a DAG → file metadata but no manifests', async () => {
    const result = await derive({ dag: {}, yamlPath: ['slug'], docid: 'crdt:abc123' });

    expect(result.docid).to.equal('abc123');
    expect(result.files.assets.raw).to.equal('manifests/slug.abc123.assets.json');
    expect(result.manifests).to.eql({});
    expect(result.issues).to.eql([]);
  });

  it('playback JSON → omit absent fields, retain a zero pause and an empty title', async () => {
    const { manifests, issues } = await derive(slug(mediaYaml));

    expect(issues).to.eql([]);
    expect(Json.parse(Json.stringify(manifests.playback))).to.eql({
      docid,
      composition: [
        { src: 'intro.webm' },
        { src: 'clip.webm', slice: '00:00:03..00:00:10' },
        { src: 'outro.webm' },
      ],
      beats: [
        {
          src: { kind: 'video', logicalPath: 'intro.webm', time: 0 },
          payload: { text: { headline: 'Intro', body: 'Welcome' } },
        },
        {
          src: { kind: 'video', logicalPath: 'intro.webm', time: 1000 },
          pause: 0,
          payload: { title: '' },
        },
      ],
    });
    expect(manifests.tree?.tree).to.eql([{ slug: 'Intro', ref: 'crdt:intro' }]);
  });

  it('asset JSON → unknown stats stay absent; measured zeros survive', async () => {
    const { manifests, issues } = await derive({
      ...slug(mediaYaml),
      assetResolver: ({ kind, logicalPath }) =>
        Promise.resolve({
          ok: true,
          value: {
            kind,
            logicalPath,
            hash: 'a'.repeat(64),
            ...(logicalPath === 'intro.webm' ? {} : { bytes: new Uint8Array(42) }),
            ...(logicalPath === 'clip.webm' ? { stats: { bytes: 0 } } : {}),
          },
        }),
      durationProbe: ({ asset }) =>
        Promise.resolve(asset.logicalPath === 'clip.webm' ? 0 : undefined),
    });

    expect(issues).to.eql([]);
    expect(manifests).to.have.keys('assets', 'playback', 'tree');
    const assets = Json.parse<t.SlugAssetsManifest>(Json.stringify(manifests.assets));
    expect(assets?.assets.map(({ logicalPath, stats }) => [logicalPath, stats])).to.deep.members([
      ['intro.webm', {}],
      ['clip.webm', { bytes: 0, duration: 0 }],
      ['outro.webm', { bytes: 42 }],
    ]);
  });

  for (const hasRawBytes of [false, true]) {
    it(`rejects a null byte count ${hasRawBytes ? 'with' : 'without'} raw bytes`, async () => {
      const { manifests, issues } = await derive({
        ...slug(mediaYaml),
        assetResolver: ({ kind, logicalPath }) =>
          Promise.resolve({
            ok: true,
            value: {
              kind,
              logicalPath,
              hash: 'a'.repeat(64),
              // Simulate an untyped resolver supplying an invalid count.
              stats: { bytes: null as unknown as number },
              ...(hasRawBytes ? { bytes: new Uint8Array(42) } : {}),
            },
          }),
        durationProbe: () => Promise.resolve(0),
      });

      expect(issues).to.have.length(1);
      const [issue] = issues;
      expect(issue.kind).to.equal('sequence:assets:not-exported');
      expect(issue.message).to.include('stats/bytes');
      expect(manifests).not.to.have.property('assets');
      expect(Json.parse<t.SpecTimelineManifest>(Json.stringify(manifests.playback))?.docid).to.eql(
        docid,
      );
    });
  }

  it('tree-only slug → playback is optional unless required', async () => {
    const input = slug(treeYaml);
    const optional = await derive(input);
    const required = await derive({ ...input, requirePlayback: true });

    expect(optional.manifests).to.eql({ tree: { tree: [{ slug: 'Intro', ref: 'crdt:intro' }] } });
    expect(optional.issues).to.eql([]);
    expect(required.manifests).to.eql(optional.manifests);
    expect(required.issues).to.have.length(1);
    const [issue] = required.issues;
    expect(issue).to.include({
      kind: 'sequence:playback:not-exported',
      severity: 'error',
      raw: 'manifests/slug.media-sequence.playback.json',
    });
    expect(issue.message).to.include('Playback manifest could not be generated');
  });
});

async function derive(args: t.SlugBundleTransform.DeriveArgs) {
  const result = await SlugBundleTransform.derive(args);
  if (!result.ok) throw result.error;
  return result.value;
}

function slug(yaml: string) {
  return { docid, yamlPath: [], dag: { nodes: [{ id: docid, doc: { current: yaml } }] } };
}

const mediaYaml = Str.dedent(`
  traits:
    - { of: media-composition, as: sequence }
    - { of: slug-tree, as: nav }
  data:
    sequence:
      - video: intro.webm
        timestamps:
          00:00:00.000: { text: { headline: Intro, body: Welcome } }
          00:00:01.000: { pause: 0s, title: '' }
      - video: clip.webm
        slice: '00:00:03..00:00:10'
      - video: outro.webm
    nav:
      tree: [{ slug: Intro, ref: 'crdt:intro' }]
`);

const treeYaml = Str.dedent(`
  traits:
    - { of: slug-tree, as: nav }
  data:
    nav:
      tree: [{ slug: Intro, ref: 'crdt:intro' }]
`);
