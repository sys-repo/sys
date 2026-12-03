import { type ResolvedProfileRun, resolveRun } from '../../src/m.cli/m.profiles/u/u.resolve.run.ts';
import { runPrepared } from '../../src/m.cli/m.run.ts';
import { PiArgs } from '../../src/m.cli/u/u.args.ts';
import { withInherit } from '../../src/m.cli/u/u.inherit.ts';
import { PiSandboxReport } from '../../src/m.cli/u/u.report.sandbox.ts';
import { describe, expect, Fs, it, Json, Process, type t } from '../common.ts';
import { readText } from './u.profile.permissions.probe.ts';

const TEMP_ENV = ['TMPDIR', 'TMP', 'TEMP'] as const;
const OPTIONS = { extensions: false, ocrPreflight: false };
const MARK = { read: 'read grant only', write: 'write grant only', context: 'context input only' };
const denied = { read: false, write: false };
const granted = { read: true, write: true };

describe('Pi: scoped profile permissions', () => {
  it('no additional grants → exact read/write files, with context sources still denied', async () => {
    const fixture = await createFixture();
    const { paths, input } = fixture;
    const context = { append: ['../outside/context,only.md'] };
    try {
      await fixture.prepare();
      setTemp(paths.temp);
      await Fs.writeJson(input.config, { sandbox: { context } }, { throw: true });
      const control = await fixture.observe(await resolveRun(input, OPTIONS));

      expect(control).to.deep.include({
        files: [denied, denied, denied, denied],
        parent: [false, false],
        ffi: [true, false],
        temp: [granted, denied],
      });
      expect(await readText(paths.write)).to.eql(MARK.write);

      const capability = {
        read: ['../outside/read only.txt'],
        write: ['../outside/write only.txt'],
      };
      await Fs.writeJson(input.config, { sandbox: { capability, context } }, { throw: true });
      const resolved = await resolveRun(input, OPTIONS);
      const report = await PiSandboxReport.write({
        cwd: input.cwd.root,
        sandbox: resolved.sandbox,
      });
      setTemp(paths.laterTemp);
      const preview = await resolveRun(input, { ...OPTIONS, stage: 'preview' });
      const observed = await fixture.observe(resolved);

      const previewWrites = preview.sandbox.write?.detail;
      expect(previewWrites).to.include(paths.laterTemp).and.not.to.include(paths.temp);
      expect(observed).to.deep.include({
        files: [{ read: true, write: false }, { read: false, write: true }, denied, denied],
        parent: [false, false],
        ffi: [true, false],
        temp: [granted, denied],
      });
      expect(observed).to.have.property('bundle')
        .that.includes(`## ${paths.context}\n\n${MARK.context}`)
        .and.not.includes(MARK.read)
        .and.not.includes(MARK.write);
      expect(await readText(paths.write)).to.eql('child wrote this file');
      expect(await readText(paths.read)).to.eql(MARK.read);
      expect(await readText(paths.laterTempFile)).to.eql('later temp');
      assertReport(await readText(report), paths);
    } finally {
      await fixture.dispose();
    }
  });
});

async function createFixture() {
  const parent = Fs.resolve(import.meta.dirname ?? '.', '../../.tmp');
  await Fs.ensureDir(parent);
  const previous = TEMP_ENV.map((key) => ({ key, value: Deno.env.get(key) }));
  const dir = (await Fs.makeTempDir({ dir: parent, prefix: 'profile-permissions.' })).absolute;
  const root = Fs.join(dir, 'runtime');
  const invoked = Fs.join(root, 'nested');
  const outside = Fs.join(dir, 'outside');
  const temp = Fs.join(dir, 'temp');
  const laterTemp = Fs.join(dir, 'later-temp');
  const paths = {
    temp,
    laterTemp,
    tempFile: Fs.join(temp, 'probe.txt'),
    laterTempFile: Fs.join(laterTemp, 'probe.txt'),
    read: Fs.join(outside, 'read only.txt'),
    write: Fs.join(outside, 'write only.txt'),
    context: Fs.join(outside, 'context,only.md'),
    sibling: Fs.join(outside, 'unrelated.txt'),
  };
  const ffi = PiArgs.toDenoDir(root);
  const ffiSibling = Fs.join(PiArgs.toTmpDir(root), 'not-deno');
  const pkg = Fs.join(dir, 'probe.mjs');
  const args = [
    paths.read,
    paths.write,
    paths.context,
    paths.sibling,
    outside,
    ffi,
    ffiSibling,
    paths.tempFile,
    paths.laterTempFile,
  ];
  const input = { cwd: { root, invoked }, config: Fs.join(dir, 'profile.yaml'), pkg, args };
  let unsettled = false;

  async function capture(request: t.Process.InvokeArgs) {
    unsettled = true;
    const output = await Process.capture({
      ...request,
      executionTimeout: 30_000,
      maxStdoutBytes: 8_192,
      maxStderrBytes: 16_384,
    });
    unsettled = output.outcome === 'failed' ||
      (output.outcome !== 'failed-to-start' && output.status === null);
    if (output.outcome !== 'exited' || !output.success) {
      throw new Error(`Probe ${output.outcome}: ${output.text.stderr}`);
    }
    expect(output.stdoutTruncated).to.eql(false);
    expect(output.stderrTruncated).to.eql(false);
    return output;
  }

  return {
    paths,
    input,
    async prepare() {
      for (const path of [invoked, ffi, ffiSibling]) await Fs.ensureDir(path);
      const contents = [
        [paths.read, MARK.read],
        [paths.write, MARK.write],
        [paths.context, MARK.context],
        [paths.sibling, 'unrelated'],
        [paths.tempFile, 'original temp'],
        [paths.laterTempFile, 'later temp'],
      ];
      for (const [path, text] of contents) await Fs.write(path, text, { throw: true });
      // The launched child has a fresh private DENO_DIR. Prepare its dependencies outside that boundary.
      await capture({
        cmd: Deno.execPath(),
        cwd: import.meta.dirname,
        args: [
          'bundle',
          '--frozen',
          '--deny-import',
          '--platform=deno',
          `--output=${pkg}`,
          './u.profile.permissions.probe.ts',
        ],
      });
    },
    async observe(resolved: ResolvedProfileRun) {
      let observation: unknown;
      await withInherit(async (request) => {
        expect(request.cwd).to.eql(invoked);
        const output = await capture({ ...request, cmd: Deno.execPath(), clearEnv: true });
        observation = Json.parse(output.text.stdout);
        return { code: output.code, success: output.success, signal: output.signal };
      }, () => runPrepared(resolved));
      return observation;
    },
    async dispose() {
      for (const { key, value } of previous) {
        if (value === undefined) Deno.env.delete(key);
        else Deno.env.set(key, value);
      }
      if (unsettled) console.warn(`Child settlement unconfirmed; fixture retained at ${dir}`);
      else await Fs.remove(dir);
    },
  };
}

function setTemp(dir: string) {
  for (const key of TEMP_ENV) Deno.env.set(key, dir);
}

function assertReport(report: string, paths: Awaited<ReturnType<typeof createFixture>>['paths']) {
  const { read, write, context, temp, laterTemp } = paths;
  const readable = reportSection(report, 'Readable Paths');
  const writable = reportSection(report, 'Writable Paths');
  expect(readable).to.include.members([`- ${read}`, `- ${temp}`]);
  expect(readable).not.to.include.any.members([`- ${write}`, `- ${context}`, `- ${laterTemp}`]);
  expect(writable).to.include.members([`- ${write}`, `- ${temp}`]);
  expect(writable).not.to.include.any.members([`- ${read}`, `- ${context}`, `- ${laterTemp}`]);
  expect(reportSection(report, 'Context Files')).to.eql([`- ${context}`]);
}

function reportSection(report: string, heading: string) {
  const section = report.split(`\n## ${heading}\n`)[1];
  if (section === undefined) throw new Error(`Missing report section: ${heading}`);
  return section.trimEnd().split('\n\n')[0].split('\n');
}
