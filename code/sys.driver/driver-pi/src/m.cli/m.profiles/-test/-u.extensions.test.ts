import { describe, expect, it } from '../../../-test.ts';
import { Fs } from '../common.ts';
import { resolveExtensions, type ResolveExtensionsInput } from '../u/u.resolve.extensions.ts';
import { Ocr } from '../../../m.core/m.extension/m.ocr/mod.ts';
import { importGenerated, ocrExecutables } from '../../../m.core/m.extension/m.ocr/-test/u.fixture.generated.ts';
import type { ImageBlock, RegisteredTool, TextBlock } from '../../../m.core/m.extension/m.ocr/tmpl/t.ts';
import { Sandbox } from '../../../m.core/m.extension/m.sandbox/mod.ts';

describe('@sys/driver-pi/cli/Profiles/extension resolution', () => {
  it('ZIP omission, empty policy, and enablement → one loader with matching tools and prompts', async () => {
    const cwd = (await Fs.makeTempDir({ prefix: 'pi.extensions.' })).absolute;
    try {
      for (const zip of [undefined, {}, { enabled: true }]) {
        const resolved = await resolveExtensions({ ...inputOf(cwd), zip });
        const path = Fs.join(cwd, '.pi/@sys/extensions/zip/mod.read.ts');
        expect(resolved.args).to.eql(['--extension', path]);
        expect(resolved.tools).to.eql(['zip_inspect', 'zip_test']);
        expect(resolved.contributions).to.eql(['ZIP tool contract']);
        expect(resolved.promptArgs[0]).to.eql('--append-system-prompt');
        expect(resolved.promptArgs[1]).to.contain('- zip_inspect:');
        expect(resolved.promptArgs[1]).to.contain('- zip_test:');
        expect((await Fs.readText(path)).ok).to.eql(true);
      }
    } finally {
      await Fs.remove(cwd);
    }
  });

  it('cooperative opt-in → both entries materialize before matching tool and prompt advertisement', async () => {
    const cwd = (await Fs.makeTempDir({ prefix: 'pi.extensions.extract.' })).absolute;
    try {
      const input = { ...inputOf(cwd), zip: { enabled: true, extract: 'cooperative' } } as const;
      const resolved = await resolveExtensions(input);
      const base = Fs.join(cwd, '.pi/@sys/extensions/zip');
      expect(resolved.args).to.eql([
        '--extension',
        Fs.join(base, 'mod.read.ts'),
        '--extension',
        Fs.join(base, 'mod.extract.ts'),
      ]);
      expect(resolved.tools).to.eql(['zip_inspect', 'zip_test', 'zip_extract']);
      expect(resolved.promptArgs.join('\n')).to.include('Cooperative filesystem only');
      expect((await Fs.readText(Fs.join(base, 'mod.extract.ts'))).ok).to.eql(true);
      const readonly = await resolveExtensions(inputOf(cwd));
      expect(readonly.args).to.eql(['--extension', Fs.join(base, 'mod.read.ts')]);
      expect(readonly.tools).not.to.include('zip_extract');
    } finally {
      await Fs.remove(cwd);
    }
  });

  it('failed extraction materialization → no successful resolution or advertisement', async () => {
    const cwd = (await Fs.makeTempDir({ prefix: 'pi.extensions.extract-failure.' })).absolute;
    try {
      await Fs.ensureDir(Fs.join(cwd, '.pi/@sys/extensions/zip/mod.extract.ts'));
      let failed = false;
      try {
        await resolveExtensions({
          ...inputOf(cwd),
          zip: { enabled: true, extract: 'cooperative' },
        });
      } catch {
        failed = true;
      }
      expect(failed).to.eql(true);
    } finally {
      await Fs.remove(cwd);
    }
  });

  it('explicit opt-out → no ZIP loader, prompt, tool names, or materialization', async () => {
    const cwd = (await Fs.makeTempDir({ prefix: 'pi.extensions.' })).absolute;
    try {
      const result = await resolveExtensions({ ...inputOf(cwd), zip: { enabled: false } });
      expect(result).to.eql({ args: [], promptArgs: [], tools: [], contributions: [] });
      expect(await Fs.exists(Fs.join(cwd, '.pi'))).to.eql(false);
    } finally {
      await Fs.remove(cwd);
    }
  });

  it('extension-suppressed preview → no output or materialization, even with absent roots', async () => {
    const cwd = (await Fs.makeTempDir({ prefix: 'pi.extensions.' })).absolute;
    try {
      const absent = Fs.join(cwd, 'not-created');
      const input = inputOf(absent);
      const result = await resolveExtensions({ ...input, enabled: false, zip: { enabled: true } });
      expect(result).to.eql({ args: [], promptArgs: [], tools: [], contributions: [] });
      expect(await Fs.exists(absent)).to.eql(false);
    } finally {
      await Fs.remove(cwd);
    }
  });

  it('file and symlink read grants → do not block ZIP or broaden to parent directories', async () => {
    const cwd = (await Fs.makeTempDir({ prefix: 'pi.extensions.' })).absolute;
    const exactRoot = (await Fs.makeTempDir({ prefix: 'pi.extensions.files.' })).absolute;
    const directoryRoot = (await Fs.makeTempDir({ prefix: 'pi.extensions.directory.' })).absolute;
    const file = Fs.join(exactRoot, 'notes.txt');
    const alias = Fs.join(exactRoot, 'notes.alias');
    try {
      await Fs.write(file, 'notes', { throw: true });
      await Fs.ensureSymlink(file, alias);
      const sandboxFs = Sandbox.Fs.resolvePolicy({
        cwd: { invoked: cwd, git: cwd },
        read: [file, alias, directoryRoot],
        remove: { enabled: false },
        move: { enabled: false },
        copy: { enabled: false },
      });

      const resolved = await resolveExtensions({ ...inputOf(cwd), sandboxFs });
      expect(resolved.tools).to.eql(['zip_inspect', 'zip_test']);

      const generated = await Fs.readText(Fs.join(cwd, '.pi/@sys/extensions/zip/mod.read.ts'));
      expect(generated.data).to.contain(directoryRoot);
      expect(generated.data).not.to.contain(exactRoot);
      expect(generated.data).not.to.contain(file);
      expect(generated.data).not.to.contain(alias);
    } finally {
      await Fs.remove(cwd);
      await Fs.remove(exactRoot);
      await Fs.remove(directoryRoot);
    }
  });

  it('external exact-file grants do not authorize parent-directory PDF snapshots or exports', async () => {
    const cwd = (await Fs.makeTempDir()).absolute;
    const external = (await Fs.makeTempDir()).absolute;
    const path = Fs.join(external, 'scan.pdf');
    try {
      await Fs.write(path, '%PDF fixture', { throw: true });
      const roots = { invoked: cwd, git: cwd };
      const sandboxFs = Sandbox.Fs.resolvePolicy({ cwd: roots, read: [path], write: [path] });
      const ocr = {
        cwd: roots, read: [path], executables: ocrExecutables(),
        policy: Ocr.Resolve.policy({ pdf: { enabled: true } }),
      };
      const resolved = await resolveExtensions({ cwd, enabled: true, zip: { enabled: false }, sandboxFs, ocr });
      const mod = await importGenerated(resolved.args.find((arg) => arg.endsWith('/ocr/mod.ts'))!);
      type Tool = RegisteredTool<unknown, unknown, TextBlock | ImageBlock>;
      const tools = new Map<string, Tool>();
      const commands: string[] = [];
      mod.__ocrPdfTest.register({ registerTool: (tool) => tools.set(tool.name, tool as Tool) }, async (cmd) => {
        commands.push(...cmd.args);
        return { code: 1, stdout: '', stderr: 'metadata probe' };
      });
      const call = (name: string, params: unknown) => tools.get(name)!.execute(
        'id', params, undefined, undefined, { cwd, model: { input: ['image'] } },
      );
      await call('inspect_pdf_page', { path, page: 1 });
      expect(commands).to.include(path);
      commands.length = 0;
      const receipt = await call('inspect_pdf_page', { path, page: 1, receipt: true });
      expect(receipt.isError).to.eql(true);
      const save = await call('export_pdf_page_png', { path, page: 1, directory: external });
      expect(save.isError).to.eql(true);
      expect(save.content[0]).to.include({ text: 'Destination requires a configured writable directory.' });
      expect(commands).to.eql([]);
      expect(await Fs.exists(Fs.join(external, '0001.png'))).to.eql(false);
    } finally {
      await Fs.remove(external);
      await Fs.remove(cwd);
    }
  });

  it('materialization → preserves unrelated extension files', async () => {
    const cwd = (await Fs.makeTempDir({ prefix: 'pi.extensions.' })).absolute;
    const foreign = Fs.join(cwd, '.pi/@sys/extensions/zip/foreign.ts');
    try {
      await Fs.write(foreign, 'foreign content', { throw: true });
      await resolveExtensions(inputOf(cwd));
      expect((await Fs.readText(foreign)).data).to.eql('foreign content');
      expect(await Fs.exists(Fs.join(cwd, '.pi/@sys/extensions/zip/mod.read.ts'))).to.eql(true);
    } finally {
      await Fs.remove(cwd);
    }
  });
});

/** ZIP-only policy keeps these tests focused on the resolved extension state. */
function inputOf(cwd: string): ResolveExtensionsInput {
  return {
    cwd,
    enabled: true,
    sandboxFs: Sandbox.Fs.resolvePolicy({
      cwd: { invoked: cwd, git: cwd },
      remove: { enabled: false },
      move: { enabled: false },
      copy: { enabled: false },
    }),
  };
}
