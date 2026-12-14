import { describe, expect, expectError, it } from '../../-test.ts';
import { Fs, Is, Path, type t } from '../common.ts';
import { PiArgs } from '../u/u.args.ts';
import { PI_AGENT_IMPORT, PI_AGENT_IMPORT_BASE } from '../u/u.resolve.pkg.ts';

describe(`@sys/driver-pi/cli/u.args`, () => {
  it('parse → recognizes wrapper help and preserves passthrough argv otherwise', () => {
    expect(PiArgs.parse(['-h'])).to.eql({ help: true, _: [] });
    expect(PiArgs.parse(['--model', 'gpt-5.4'])).to.eql({
      help: false,
      _: ['--model', 'gpt-5.4'],
    });
    expect(PiArgs.parse(['--git-root', 'cwd', '--', '--model', 'gpt-5.4'])).to.eql({
      help: false,
      gitRoot: 'cwd',
      _: ['--model', 'gpt-5.4'],
    });
    expect(PiArgs.parse(['--git-root=cwd', '--model', 'gpt-5.4'])).to.eql({
      help: false,
      gitRoot: 'cwd',
      _: ['--model', 'gpt-5.4'],
    });
    expect(PiArgs.parse(['--git-root', 'none', '--model', 'gpt-5.4'])).to.eql({
      help: false,
      gitRoot: 'none',
      _: ['--model', 'gpt-5.4'],
    });
    expect(PiArgs.parse(['-A', '--model', 'gpt-5.4'])).to.eql({
      help: false,
      allowAll: true,
      _: ['--model', 'gpt-5.4'],
    });
    expect(PiArgs.parse(['--allow-all', '--', '--allow-all'])).to.eql({
      help: false,
      allowAll: true,
      _: ['--allow-all'],
    });
  });

  it('parse → rejects unsupported git root modes', () => {
    expect(() => PiArgs.parse(['--git-root', 'elsewhere'])).to.throw(
      'Unsupported --git-root value: elsewhere. Expected one of: walk-up, cwd, none',
    );
  });

  it('toAgentDir / toDenoDir / toHomeDir → derive local runtime directories', () => {
    const cwd = '/tmp/pi-cli-test' as t.StringDir;
    expect(PiArgs.toAgentDir(cwd)).to.eql('/tmp/pi-cli-test/.pi/agent');
    expect(PiArgs.toSysDir(cwd)).to.eql('/tmp/pi-cli-test/.pi/@sys');
    expect(PiArgs.toTmpDir(cwd)).to.eql('/tmp/pi-cli-test/.pi/@sys/tmp');
    expect(PiArgs.toDenoDir(cwd)).to.eql('/tmp/pi-cli-test/.pi/@sys/tmp/deno');
    expect(PiArgs.toHomeDir(cwd)).to.eql('/tmp/pi-cli-test/.pi/@sys/tmp/home');
  });

  it('toArgs → assembles pi launch args with scoped permissions', async () => {
    const cwd = '/tmp/pi-cli-test';
    const pkg = `${PI_AGENT_IMPORT_BASE}@9.9.9`;
    const tmp = '/tmp/pi-cli-runtime';
    const args = await withTempEnv(
      { TMPDIR: tmp },
      () => PiArgs.toArgs(cwd, ['--help'], [], ['/tmp/pi-cli-write'], { pkg }),
    );
    const readArg = findArg(args, '--allow-read=');
    const writeArg = findArg(args, '--allow-write=');
    const sysArg = findArg(args, '--allow-sys=');

    expect(args).to.include('run');
    expect(args).to.include('--no-prompt');
    expect(args).not.to.include('--no-config');
    expect(args).to.include('--no-lock');
    expect(args).to.include('--no-context-files');
    expect(args).to.include(pkg);
    expect(args).to.include('--help');
    expect(args).to.include(`--allow-ffi=${Fs.join(cwd, '.pi', '@sys', 'tmp', 'deno')}`);
    expect(readArg).to.contain(cwd);
    expect(readArg).to.contain(Fs.join(cwd, '.pi', '@sys', 'tmp', 'deno'));
    expect(readArg).to.contain('/bin/bash');
    expect(readArg).not.to.contain(Fs.join(cwd, '.agents', 'skills'));
    expect(readArg).not.to.contain('/tmp/.agents/skills');
    expect(readArg).not.to.contain('/tmp/.git');
    expect(writeArg).to.contain(cwd);
    expect(writeArg).to.contain('/tmp/pi-cli-write');
    expect(writeArg).to.contain(tmp);
    expect(sysArg).to.contain('homedir');
    expect(sysArg).to.contain('osRelease');
    expect(sysArg).to.contain('uid');
  });

  it('toArgs → refuses unrepresentable read, write and derived FFI paths', async () => {
    const cwd = '/tmp/pi-cli-test';
    const options = { pkg: PI_AGENT_IMPORT };
    const target = Fs.join('/tmp/fixture,home', 'file');
    const commaRoot = '/tmp/runtime,root';

    const read = await expectError(() => PiArgs.toArgs(cwd, [], [target], [], options));
    const write = await expectError(() => PiArgs.toArgs(cwd, [], [], [target], options));
    const ffi = await expectError(() => PiArgs.toArgs(commaRoot, [], [], [], options));
    const allowAll = await PiArgs.toArgs(commaRoot, [], [target], [target], {
      ...options,
      allowAll: true,
    });

    expect(read.message).to.include('--allow-read').and.to.include(target);
    expect(write.message).to.include('--allow-write').and.to.include(target);
    expect(ffi.message).to.include('--allow-ffi').and.to.include(PiArgs.toDenoDir(commaRoot));
    expect(allowAll).to.include('--allow-all');
  });

  it('toArgs → refuses a NUL in a grant and escapes it in the diagnostic', async () => {
    const target = '/tmp/a\u0000b';
    const error = await expectError(() =>
      PiArgs.toArgs('/tmp/pi-cli-test', [], [target], [], { pkg: PI_AGENT_IMPORT })
    );

    expect(error.message).to.include('--allow-read').and.to.include('/tmp/a\\u0000b');
  });

  it('toArgs → refuses a comma in the implicit TMPDIR read grant', async () => {
    const tmp = '/tmp/launcher,temp';
    const toArgs = () => PiArgs.toArgs('/tmp/pi-cli-test', [], [], [], { pkg: PI_AGENT_IMPORT });
    const error = await withTempEnv({ TMPDIR: tmp }, () => expectError(toArgs));

    expect(error.message).to.include('--allow-read').and.to.include(tmp);
  });

  it('toArgs → adds only one Deno-prefix preload and preserves Pi argv and scopes', async () => {
    const cwd = '/tmp/pi-cli-test' as t.StringDir;
    const pkg = PI_AGENT_IMPORT;
    const preload = '/tmp/pi-cli-test/.pi/@sys/tmp/pi-preload.owned space/preload.mjs';
    const passthrough = [
      '--model',
      'candidate',
      '--preload=pi-owned',
      '--',
      '--preload',
      'literal',
    ];
    for (const allowAll of [false, true]) {
      const options = { pkg, allowAll };
      const baseline = await PiArgs.toArgs(cwd, passthrough, [], [], options);
      const actual = [...await PiArgs.toArgs(cwd, passthrough, [], [], { ...options, preload })];
      const main = actual.indexOf(pkg);
      expect(actual.slice(0, main).filter((arg) => arg.startsWith('--preload'))).to.eql([
        `--preload=${preload}`,
      ]);
      expect(actual[main - 1]).to.eql(`--preload=${preload}`);
      actual.splice(main - 1, 1);
      expect(actual).to.eql(baseline);
      expect(actual.slice(-passthrough.length)).to.eql(passthrough);
    }
  });

  it('toArgs → grants full Deno permissions for explicit debug launches', async () => {
    const cwd = '/tmp/pi-cli-test' as t.StringDir;
    const args = [...await PiArgs.toArgs(cwd, ['--help'], [], [], { allowAll: true })];

    expect(args).to.include('--allow-all');
    expect(args).not.to.include('--allow-env');
    expect(args).not.to.include('--allow-net');
    expect(args).not.to.include('--allow-run');
    expect(args.some((arg) => arg.startsWith('--allow-read='))).to.eql(false);
    expect(args.some((arg) => arg.startsWith('--allow-write='))).to.eql(false);
    expect(args.some((arg) => arg.startsWith('--allow-ffi='))).to.eql(false);
    expect(args.some((arg) => arg.startsWith('--allow-sys='))).to.eql(false);
  });

  it('toArgs → resolves the Pi package spec from canonical deps when present above cwd', async () => {
    const depsDir = (await Fs.makeTempDir({ prefix: 'driver-pi.args.test.' }))
      .absolute as t.StringDir;
    const cwd = Fs.join(depsDir, 'pkg') as t.StringDir;
    const depsPath = Fs.join(depsDir, 'deps.yaml');
    const pkg = `${PI_AGENT_IMPORT_BASE}@1.2.3`;
    try {
      await Fs.ensureDir(cwd);
      await Fs.write(
        depsPath,
        `deno.json:\n  - import: ${pkg}\n`,
      );

      const args = [...(await PiArgs.toArgs(cwd, ['--help']))];
      expect(args).not.to.include('--no-config');
      expect(args).to.include('--no-lock');
      expect(args).to.include('--no-context-files');
      expect(args).to.include(pkg);
    } finally {
      await Fs.remove(depsDir);
    }
  });

  it('toArgs → falls back to the platform tmp dir when temp env vars are absent', async () => {
    const cwd = '/tmp/pi-cli-test';
    const absent = { TMPDIR: undefined, TMP: undefined, TEMP: undefined };
    await withTempEnv(absent, async () => {
      const args = await PiArgs.toArgs(cwd, ['--help']);
      expect(args).not.to.include('--no-config');
      expect(args).to.include('--no-lock');
      const readArg = findArg(args, '--allow-read=');
      const writeArg = findArg(args, '--allow-write=');
      const tmpDir = await toPlatformTmpDir();

      expect(readArg).to.contain(tmpDir);
      expect(writeArg).to.contain(tmpDir);
    });
  });
});

function findArg(args: readonly string[], prefix: string) {
  const value = args.find((arg) => arg.startsWith(prefix));
  expect(value).to.be.a('string');
  return value as string;
}

/** Set real launcher inputs for this test; omitted keys are never touched. */
async function withTempEnv<T>(
  overrides: Partial<Record<'TMPDIR' | 'TMP' | 'TEMP', string | undefined>>,
  run: () => Promise<T>,
) {
  const entries = Object.entries(overrides);
  const previous = entries.map(([key]) => [key, Deno.env.get(key)] as const);
  function assign(key: string, value: string | undefined) {
    if (Is.str(value)) Deno.env.set(key, value);
    else Deno.env.delete(key);
  }
  try {
    for (const [key, value] of entries) assign(key, value);
    return await run();
  } finally {
    for (const [key, value] of previous) assign(key, value);
  }
}

async function toPlatformTmpDir() {
  const probe = await Fs.makeTempDir({ prefix: 'driver-pi.cli.test.' });
  try {
    return Path.dirname(probe.absolute) as t.StringDir;
  } finally {
    await Fs.remove(probe.absolute);
  }
}
