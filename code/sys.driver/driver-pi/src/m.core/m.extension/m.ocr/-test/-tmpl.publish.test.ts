import { describe, expect, it } from '../../../../-test.ts';
import { Fs, Path } from '../common.ts';
import { Ocr } from '../mod.ts';
import type { CommandRunner, ImageBlock, RegisteredTool, TextBlock } from '../tmpl/t.ts';
import { importGenerated, ocrExecutables } from './u.fixture.generated.ts';

const original = new TextEncoder().encode('%PDF-original');
const changed = new TextEncoder().encode('%PDF-replaced');
const png = Uint8Array.fromBase64('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR4nGNgAAAAAgABSK+kcQAAAABJRU5ErkJggg==');
const inspect = 'inspect_pdf_page';
const publish = 'publish_pdf_bundle';
const path = 'scan.pdf';
const page = 2;
const markdown = 'Passage A → Note X';
const bundle = 'scan.pdf.bundle';
const input = (receipt: string, keepPng = false) => ({
  path, directory: '.', selection: [page], copyWholeSource: true,
  pages: [{ page, markdown, receipt, keepPng }],
});

async function fixture(copy = true) {
  const cwd = (await Fs.makeTempDir({ prefix: 'pdf-bundle.' })).absolute;
  const source = Fs.join(cwd, path);
  await Fs.write(source, original, { throw: true });
  const read = Ocr.resolveExtensionPolicy({
    cwd: { invoked: cwd, git: cwd }, policy: Ocr.Resolve.policy({ pdf: { enabled: true } }), executables: ocrExecutables(),
  });
  const policy = { ...read, publication: { copy, writeRoots: [cwd], protectedRoots: read.protectedRoots } };
  const mod = await importGenerated((await Ocr.write({ cwd, policy })).path);
  const commands: Parameters<CommandRunner>[0][] = [];
  const state = { truncate: false, before: undefined as (() => Promise<void>) | undefined };
  const command: CommandRunner = async (cmd) => {
    commands.push(cmd);
    if (cmd.cmd.endsWith('/tesseract')) return { code: 0, stdout: 'text', stderr: '', stdoutTruncated: state.truncate };
    expect(cmd.args).to.include('-');
    expect(cmd.stdin).to.eql(original);
    expect(cmd.args).not.to.include(source);
    await state.before?.();
    const physical = cmd.args.includes('-f') ? cmd.args[cmd.args.indexOf('-f') + 1] : page;
    return cmd.binaryStdout ? { code: 0, stdoutBytes: png, stdout: '', stderr: '' } :
      { code: 0, stdout: `Pages: 4\nPage    ${physical} size: 612 x 792 pts\n`, stderr: '' };
  };
  function instance() {
    const tools = new Map<string, RegisteredTool<unknown, unknown, ImageBlock | TextBlock>>();
    mod.__ocrPdfTest.register({ registerTool: (tool) => tools.set(tool.name, tool as RegisteredTool<unknown, unknown, ImageBlock | TextBlock>) }, command);
    expect([...tools.keys()]).to.eql(Ocr.toolNames(policy));
    const contracts = [...Ocr.toPromptArgs(policy).join('\n').matchAll(/^# Runtime Tool Contract: (\w+)$/gm)];
    expect(contracts.map((m) => m[1])).to.eql([...tools.keys()]);
    return async (name: string, params: unknown, signal?: AbortSignal) => {
      const tool = tools.get(name);
      if (!tool) throw new Error(`Not registered: ${name}`);
      return await tool.execute('call', params, signal, undefined, { cwd, model: { input: ['text', 'image'] } });
    };
  }
  const call = instance();
  async function receipt(mode: 'visual' | 'ocr', page = 2, read = call) {
    const res = mode === 'visual'
      ? await read(inspect, { path, page, receipt: true })
      : await read('ocr_pdf', { path, pageStart: page, pageEnd: page, receipt: true });
    expect(res.isError, String(res.content[0]?.type === 'text' && res.content[0].text)).not.to.eql(true);
    const block = res.content.find((b) => b.type === 'text' && b.text.startsWith('Receipt: '));
    if (block?.type !== 'text') throw new Error('Missing model-visible receipt.');
    return block.text.slice('Receipt: '.length);
  }
  return { cwd, source, commands, policy, state, call, instance, receipt, async [Symbol.asyncDispose]() { await Fs.remove(cwd); } };
}

describe('Pi: generated PDF publication', () => {
  for (const mode of ['visual', 'ocr'] as const) {
    it(`${mode} receipt binds the same-length source bytes, not the pathname`, async () => {
      await using f = await fixture();
      const receipt = await f.receipt(mode);
      expect(original.length).to.eql(changed.length);
      await Fs.write(f.source, changed, { throw: true });
      const stale = await f.call(publish, input(receipt));
      expect(stale.isError).to.eql(true);
      expect(await Fs.exists(Fs.join(f.cwd, bundle))).to.eql(false);
      await Fs.write(f.source, original, { throw: true });
      f.state.before = async () => { await Fs.write(f.source, changed, { throw: true }); };
      const fresh = await f.call(publish, input(receipt, true));
      expect(fresh.isError, String(fresh.content[0].type === 'text' && fresh.content[0].text)).not.to.eql(true);
      const dir = Fs.join(f.cwd, bundle);
      expect((await Fs.read(Fs.join(dir, 'source.pdf'))).data).to.eql(original);
      expect((await Fs.read(Fs.join(dir, 'pages/0002.md.png'))).data).to.eql(png);
      expect((await Fs.readText(Fs.join(dir, 'pages/0002.md'))).data).to.eql(markdown);
      expect((await Fs.read(f.source)).data).to.eql(changed);
    });
  }

  it('refuses unpaired, altered, foreign and truncated readings without publishing', async () => {
    await using f = await fixture();
    const token = await f.receipt('visual');
    const valid = input(token);
    for (const params of [input(token.replace('.2.visual.', '.1.visual.')), input(token.replace('pdf1.', 'pdf1.f')),
      { ...valid, pages: [] }, { ...valid, selection: [2, 2], pages: [...valid.pages, ...valid.pages] },
      { ...valid, copyWholeSource: false }, { ...valid, directory: '.pi' }, { ...valid, directory: Fs.dirname(f.cwd) },
    ]) expect((await f.call(publish, params)).isError).to.eql(true);
    const foreign = f.instance();
    const foreignToken = await f.receipt('visual', page, foreign);
    expect((await foreign(publish, valid)).isError).to.eql(true);
    expect((await f.call(publish, input(foreignToken))).isError).to.eql(true);
    const forged = token.replace(/(\.visual\.)(.)/, (_match, prefix, first) => prefix + (first === 'A' ? 'B' : 'A'));
    expect(forged).not.to.eql(token);
    expect((await f.call(publish, input(forged))).isError).to.eql(true);
    f.state.truncate = true;
    const truncated = await f.call('ocr_pdf', { path, pageStart: page, pageEnd: page, receipt: true });
    expect(truncated.content.some((b) => b.type === 'text' && b.text.startsWith('Receipt:'))).to.eql(false);
    expect(await Fs.exists(Fs.join(f.cwd, bundle))).to.eql(false);
  });

  it('refuses ambiguous spelling with a valid receipt before creating any output', async () => {
    await using f = await fixture();
    const valid = input(await f.receipt('visual'));
    for (const path of ['scan.pdf ', 'scan.pdf /.']) {
      const res = await f.call(publish, { ...valid, path });
      expect(res.isError).to.eql(true);
    }
    expect(await Fs.exists(Fs.join(f.cwd, bundle))).to.eql(false);
    expect(await Fs.exists(Fs.join(f.cwd, 'scan.pdf .bundle'))).to.eql(false);
  });

  for (const retained of [[], [3], [2, 3]]) {
    it(`multi-page inventory and result agree on retained pages: ${retained}`, async () => {
      await using f = await fixture();
      const selection = [2, 3];
      const pages = [];
      for (const page of selection) {
        pages.push({ page, receipt: await f.receipt('visual', page), markdown, keepPng: retained.includes(page) });
      }
      const res = await f.call(publish, { path, directory: '.', copyWholeSource: true, selection, pages });
      expect(res.isError).not.to.eql(true);
      const text = res.content[0];
      expect(text.type === 'text' && text.text).to.include(`Physical pages: 2, 3. PNG companions: ${retained.join(', ') || 'none'}.`);
      const dir = Fs.join(f.cwd, bundle);
      const entries = await Fs.glob(dir, { includeDirs: true }).find('**/*');
      const expected = ['source.pdf', 'pages', 'pages/0002.md', 'pages/0003.md', ...retained.map((p) => `pages/000${p}.md.png`)];
      expect(entries.map((e) => Path.relative(dir, e.path)).sort()).to.eql(expected.sort());
    });
  }

  it('cancellation after one rendered page leaves no partial bundle', async () => {
    await using f = await fixture();
    const pages = [];
    for (const page of [2, 3]) {
      pages.push({ page, receipt: await f.receipt('visual', page), markdown, keepPng: true });
    }
    const controller = new AbortController();
    f.commands.length = 0;
    f.state.before = async () => {
      const current = f.commands.at(-1);
      if (current?.args.includes('3')) controller.abort();
    };
    const params = { path, directory: '.', copyWholeSource: true, selection: [2, 3], pages };
    const result = await f.call(publish, params, controller.signal);
    expect(result.isError).to.eql(true);
    expect(f.commands.filter((c) => c.binaryStdout).length).to.eql(1);
    expect(await Fs.exists(Fs.join(f.cwd, bundle))).to.eql(false);
    expect((await Fs.read(f.source)).data).to.eql(original);
  });

  it('preserves corrected Markdown and uses only bundled bytes for a missing companion', async () => {
    await using f = await fixture();
    const params = input(await f.receipt('visual'));
    expect((await f.call(publish, params)).isError).not.to.eql(true);
    const md = Fs.join(f.cwd, bundle, 'pages/0002.md');
    expect(await Fs.exists(`${md}.png`)).to.eql(false);
    await Fs.write(md, 'human correction', { throw: true });
    await Fs.write(f.source, changed, { throw: true });
    expect((await f.call(publish, params)).isError).to.eql(true);
    const add = () => f.call('add_pdf_page_companion', { bundle, page });
    expect((await add()).isError).not.to.eql(true);
    expect((await add()).isError).to.eql(true);
    expect((await Fs.readText(md)).data).to.eql('human correction');
    expect((await Fs.read(`${md}.png`)).data).to.eql(png);
  });

  it('PNG export needs no copy switch and cannot replace an occupied file', async () => {
    await using f = await fixture(false);
    expect(Ocr.toolNames(f.policy)).not.to.include(publish);
    const save = () => f.call('export_pdf_page_png', { path, page, directory: '.' });
    expect((await save()).isError).not.to.eql(true);
    expect((await save()).isError).to.eql(true);
    expect((await Fs.read(Fs.join(f.cwd, '0002.png'))).data).to.eql(png);
    expect(await Fs.exists(Fs.join(f.cwd, bundle))).to.eql(false);
  });
});
