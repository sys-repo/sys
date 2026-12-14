import { describe, expect, expectError, Fs, it, Str, Testing } from '../../-test.ts';
import { Graph } from '../m.Graph.ts';
import { State } from '../m.State.ts';

describe('Workspace.Prep.Graph', () => {
  it('builds a persisted package graph from the root workspace definition', async () => {
    const fs = await Testing.dir('WorkspacePrep.Graph.build');
    await writeWorkspace(fs.dir);

    const graph = await Graph.build(fs.dir);

    expect(graph).to.eql({
      orderedPaths: ['code/pkg-a', 'code/pkg-b'],
      edges: [{ from: 'code/pkg-a', to: 'code/pkg-b' }],
    });
  });

  it('reports a bounded package cycle path with witness imports', async () => {
    const fs = await Testing.dir('WorkspacePrep.Graph.build.cycle');
    await writeCyclicWorkspace(fs.dir);

    const error = await expectError(() => Graph.build(fs.dir));

    expect(error.message).to.include(
      'Workspace.Prep.Graph.build: failed to order workspace paths (cycle): code/pkg-a → code/pkg-b → code/pkg-a',
    );
    expect(error.message).to.include('remaining: code/pkg-a, code/pkg-b, code/pkg-downstream');
    expect(error.message).to.include('witness imports:');
    expect(error.message).to.include('code/pkg-a → code/pkg-b');
    expect(error.message).to.include('code/pkg-b/src/mod.ts → code/pkg-a/src/mod.ts (code)');
    expect(error.message).to.include('code/pkg-b → code/pkg-a');
    expect(error.message).to.include('code/pkg-a/src/mod.ts → code/pkg-b/src/mod.ts (code)');
  });

  it('ensures the workspace graph snapshot file and reports unchanged on repeat writes', async () => {
    const fs = await Testing.dir('WorkspacePrep.Graph.ensure');
    await writeWorkspace(fs.dir);

    const first = await Graph.ensure({ cwd: fs.dir, silent: true });
    const statBefore = await Deno.stat(first.path);
    const textBefore = (await Fs.readText(first.path)).data;
    const second = await Graph.ensure({ cwd: fs.dir, silent: true });
    const statAfter = await Deno.stat(first.path);
    const textAfter = (await Fs.readText(first.path)).data;
    const read = await Graph.read(fs.dir);

    expect(first.changed).to.eql(true);
    expect(first.path).to.eql(State.graphFile(fs.dir));
    expect(first.snapshot.graph).to.eql({
      orderedPaths: ['code/pkg-a', 'code/pkg-b'],
      edges: [{ from: 'code/pkg-a', to: 'code/pkg-b' }],
    });

    expect(second.changed).to.eql(false);
    expect(read).to.eql(second.snapshot);
    expect(textAfter).to.eql(textBefore);
    expect(statAfter.mtime?.getTime()).to.eql(statBefore.mtime?.getTime());
  });

  it('checks whether the tracked workspace graph snapshot is current', async () => {
    const fs = await Testing.dir('WorkspacePrep.Graph.check');
    await writeWorkspace(fs.dir);

    const missing = await Graph.check(fs.dir);
    expect(missing.path).to.eql(State.graphFile(fs.dir));
    expect(missing.current).to.eql(false);
    expect(missing.existing).to.eql(undefined);
    expect(missing.expected.graph).to.eql({
      orderedPaths: ['code/pkg-a', 'code/pkg-b'],
      edges: [{ from: 'code/pkg-a', to: 'code/pkg-b' }],
    });

    await Graph.ensure({ cwd: fs.dir, silent: true });
    const current = await Graph.check(fs.dir);
    expect(current.current).to.eql(true);
    expect(current.existing?.graph).to.eql(current.expected.graph);
    expect(current.existing?.['.meta'].hash['/graph']).to.eql(
      current.expected['.meta'].hash['/graph'],
    );
    expect(current.existing?.['.meta'].hash['/graph:policy']).to.eql(
      current.expected['.meta'].hash['/graph:policy'],
    );
  });

  it('repairs a readable snapshot with an inconsistent digest from the current workspace', async () => {
    await Testing.withTmpDir(async (cwd) => {
      await writeWorkspace(cwd);
      const args = { cwd, silent: true };
      const { path, snapshot } = await Graph.ensure(args);
      const meta = snapshot['.meta'];
      await Fs.writeJson(path, {
        '.meta': { ...meta, hash: { ...meta.hash, '/graph': `sha256-${'0'.repeat(64)}` } },
        graph: { orderedPaths: ['code/pkg-a', 'code/pkg-b'], edges: [] },
      }, { throw: true });

      const error = await expectError(() => Graph.verify(args));
      expect(error.message).to.include(`Workspace graph missing or invalid at '${path}'`);
      expect((await Graph.ensure(args)).changed).to.eql(true);

      const verified = await Graph.verify(args);
      expect(verified.current).to.eql(true);
      expect(verified.existing?.graph.edges).to.eql([{ from: 'code/pkg-a', to: 'code/pkg-b' }]);
      expect(verified.existing?.['.meta'].hash['/graph']).to.eql(meta.hash['/graph']);
      expect((await Graph.ensure(args)).changed).to.eql(false);
    });
  });

  it('reads a self-consistent snapshot but finds it stale after a package import changes', async () => {
    await Testing.withTmpDir(async (cwd) => {
      await writeWorkspace(cwd);
      const { snapshot } = await Graph.ensure({ cwd, silent: true });
      const source = Fs.join(cwd, 'code/pkg-b/src/mod.ts');
      await Fs.write(source, 'export const b = "b";\n', { throw: true });

      const check = await Graph.check(cwd);
      expect(check.existing).to.eql(snapshot);
      expect(check.current).to.eql(false);
      expect(check.existing?.graph.edges).to.eql([{ from: 'code/pkg-a', to: 'code/pkg-b' }]);
      expect(check.expected.graph.edges).to.eql([]);
    });
  });

  it('suppresses graph prep phase output when silent is true', async () => {
    const fs = await Testing.dir('WorkspacePrep.Graph.ensure.silent');
    await writeWorkspace(fs.dir);

    const info = console.info;
    const logs: string[] = [];
    console.info = (...args: unknown[]) => logs.push(args.map(String).join(' '));

    try {
      await Graph.ensure({ cwd: fs.dir, silent: true });
    } finally {
      console.info = info;
    }

    expect(logs).to.eql([]);
  });
});

async function writeWorkspace(cwd: string) {
  await Fs.writeJson(Fs.join(cwd, 'deno.json'), {
    workspace: ['code/pkg-a', 'code/pkg-b'],
  });

  await writePackage(cwd, 'code/pkg-a', {
    name: '@scope/a',
    exports: { '.': './src/mod.ts' },
    files: {
      'src/mod.ts': `export const a = 'a';\n`,
    },
  });

  await writePackage(cwd, 'code/pkg-b', {
    name: '@scope/b',
    exports: { '.': './src/mod.ts' },
    files: {
      'src/mod.ts': Str.dedent(`
        import { a } from '../../pkg-a/src/mod.ts';
        export const b = a;
      `),
    },
  });
}

async function writeCyclicWorkspace(cwd: string) {
  await Fs.writeJson(Fs.join(cwd, 'deno.json'), {
    workspace: ['code/pkg-a', 'code/pkg-b', 'code/pkg-downstream'],
  });

  await writePackage(cwd, 'code/pkg-a', {
    name: '@scope/a',
    exports: { '.': './src/mod.ts' },
    files: {
      'src/mod.ts': Str.dedent(`
        import { b } from '../../pkg-b/src/mod.ts';
        export const a = b;
      `),
    },
  });

  await writePackage(cwd, 'code/pkg-b', {
    name: '@scope/b',
    exports: { '.': './src/mod.ts' },
    files: {
      'src/mod.ts': Str.dedent(`
        import { a } from '../../pkg-a/src/mod.ts';
        export const b = a;
      `),
    },
  });

  await writePackage(cwd, 'code/pkg-downstream', {
    name: '@scope/downstream',
    exports: { '.': './src/mod.ts' },
    files: {
      'src/mod.ts': Str.dedent(`
        import { b } from '../../pkg-b/src/mod.ts';
        export const downstream = b;
      `),
    },
  });
}

async function writePackage(
  cwd: string,
  path: string,
  args: {
    name: string;
    exports: Record<string, string>;
    files: Record<string, string>;
  },
) {
  await Fs.writeJson(Fs.join(cwd, path, 'deno.json'), {
    name: args.name,
    version: '1.0.0',
    exports: args.exports,
  });

  for (const [rel, source] of Object.entries(args.files)) {
    await Fs.write(Fs.join(cwd, path, rel), source);
  }
}
