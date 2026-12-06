import { describe, expect, Fs, it, Json, Testing } from '../../../-test.ts';
import { WorkspaceGraph } from '../../mod.ts';

const graph = {
  // Caller object-key order is not part of graph identity.
  edges: [{ to: 'd', from: 'b' }, { to: 'c', from: 'a' }],
  orderedPaths: ['b', 'a', 'c', 'd'],
};
// SHA-256 of this literal UTF-8 projection, with no final LF:
// {"orderedPaths":["b","a","c","d"],"edges":[{"from":"b","to":"d"},{"from":"a","to":"c"}]}
const digest = 'sha256-948f65f7fdb00d582658501373def58037806b194fad0b68f9512b85700593e6';

describe('Workspace.Graph.Snapshot.read/write', () => {
  it('ordered graph → create, write and read preserve the projection digest', async () => {
    const fs = await Testing.dir('WorkspaceGraph.Snapshot.read-write');
    const path = Fs.join(fs.dir, 'workspace.graph.json');
    const snapshot = WorkspaceGraph.Snapshot.create({ graph });
    expect(snapshot['.meta'].hash['/graph']).to.eql(digest);

    const policy = 'https://example.com/workspace-graph-policy';
    const meta = snapshot['.meta'];
    const written = await WorkspaceGraph.Snapshot.write({
      ...snapshot,
      '.meta': { ...meta, hash: { ...meta.hash, '/graph:policy': policy } },
    }, path);
    const read = await WorkspaceGraph.Snapshot.read(path);
    expect(read).to.eql(written);
    expect(read?.graph).to.eql(graph);
    expect(read?.['.meta'].hash['/graph']).to.eql(digest);
    expect(read?.['.meta'].hash['/graph:policy']).to.eql(policy);
    expect(written['.meta'].createdAt).to.eql(snapshot['.meta'].createdAt);
    expect(written['.meta'].modifiedAt).to.be.a('number');

    const reformatted = { graph, '.meta': { ...written['.meta'], modifiedAt: 7 } };
    await Fs.write(path, Json.stringify(reformatted, 0), { throw: true });
    expect(await WorkspaceGraph.Snapshot.read(path)).to.eql(reformatted);
  });

  for (
    const [change, changedGraph] of [
      ['path order', { ...graph, orderedPaths: ['a', 'b', 'c', 'd'] }],
      ['edge order', { ...graph, edges: [...graph.edges].reverse() }],
      ['edge direction', { ...graph, edges: [{ from: 'd', to: 'b' }, { from: 'a', to: 'c' }] }],
    ] as const
  ) {
    it(`rejects changed ${change} under the original digest`, async () => {
      await Testing.withTmpDir(async (dir) => {
        const path = Fs.join(dir, 'workspace.graph.json');
        const { '.meta': meta } = WorkspaceGraph.Snapshot.create({ graph });
        await Fs.writeJson(path, {
          '.meta': { ...meta, hash: { ...meta.hash, '/graph': digest } },
          graph: { orderedPaths: [...changedGraph.orderedPaths], edges: [...changedGraph.edges] },
        }, { throw: true });
        expect(await WorkspaceGraph.Snapshot.read(path)).to.eql(undefined);
      });
    });
  }

  it('overwrites legacy top-level graph fields instead of preserving stale keys', async () => {
    const fs = await Testing.dir('WorkspaceGraph.Snapshot.write.overwrite');
    const path = Fs.join(fs.dir, 'workspace.graph.json');

    await Fs.writeJson(path, {
      '.meta': {
        createdAt: 1,
        modifiedAt: 2,
        schemaVersion: 1,
        hash: { '/graph': 'sha256-old' },
        generator: {
          pkg: { name: '@sys/workspace', version: '0.0.1' },
          types: {
            '/graph': 'https://jsr.io/@sys/workspace/0.0.1/src/m.graph/t.ts',
          },
        },
      },
      orderedPaths: ['stale/a'],
      edges: [{ from: 'stale/a', to: 'stale/b' }],
      stale: true,
    });

    const snapshot = WorkspaceGraph.Snapshot.create({
      graph: {
        orderedPaths: ['code/sys/types', 'code/sys/std'],
        edges: [{ from: 'code/sys/types', to: 'code/sys/std' }],
      },
    });

    const written = await WorkspaceGraph.Snapshot.write(snapshot, path);
    const raw = await Fs.readJson<Record<string, unknown>>(path);

    expect(written.graph).to.eql(snapshot.graph);
    expect(raw.data?.graph).to.eql(snapshot.graph);
    expect(raw.data?.orderedPaths).to.eql(undefined);
    expect(raw.data?.edges).to.eql(undefined);
    expect(raw.data?.stale).to.eql(undefined);
  });
});
