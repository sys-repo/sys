import { describe, expect, expectError, it, Testing } from '@sys/testing/server';
import { Fs, Process, Str, type t } from '../common.ts';
import { type MainArgs, run } from '../main.ts';
import { main as prepCiDeno } from '../task.prep.ci.deno.ts';

const PIN = 'code/sys/workspace/src/m.ci/u.deno.ts';

describe('scripts/main prep orchestration', () => {
  it('pin refreshed during prep → the close-out process imports the new pin', async () => {
    await Testing.withTmpDir(async (cwd) => {
      const pin = Fs.join(cwd, PIN);
      const stale = "export const CI_DENO_VERSION = 'v0.0.0';";
      await Fs.write(pin, stale, { throw: true });
      const cached = await import(Fs.Path.toFileUrl(pin).href);
      await Fs.writeJson(Fs.join(cwd, 'deno.json'), {
        permissions: { dev: { read: [] } },
      }, { throw: true });
      await Fs.write(
        Fs.join(cwd, '-scripts/main.ts'),
        Str.dedent(`
          import { CI_DENO_VERSION } from '../${PIN}';
          console.log(CI_DENO_VERSION);
        `),
        { throw: true },
      );

      let seen: string | undefined;
      const api = fakeLib({
        prepCiDeno: () => prepCiDeno(cwd),
        invoke: async (args) => {
          const result = await Process.invoke({ ...args, cwd, silent: true });
          expect(result.success, result.text.stderr).to.equal(true);
          seen = result.text.stdout.trim();
          return result;
        },
      });
      await run({ 'prep-all': true }, api);
      expect(seen).not.to.equal(cached.CI_DENO_VERSION);
      expect((await Fs.readText(pin)).data).to.include(`CI_DENO_VERSION = '${seen}'`);
    });
  });

  it('pin target is a directory → prep rejects before starting the CI child', async () => {
    await Testing.withTmpDir(async (cwd) => {
      await Fs.ensureDir(Fs.join(cwd, PIN));
      let started = false;
      const api = fakeLib({
        prepCiDeno: () => prepCiDeno(cwd),
        invoke: () => {
          started = true;
          return Promise.resolve(status(0));
        },
      });
      const error = await expectError(() => run({ 'prep-all': true }, api));
      expect(error.message).to.include('u.deno.ts');
      expect(started).to.equal(false);
    });
  });

  it('--prep-pkg only syncs package metadata', async () => {
    const calls: unknown[] = [];
    const api = fakeLib({
      prepPkg: () => {
        calls.push(['prepPkg']);
        return Promise.resolve();
      },
    });

    await run({ 'prep-pkg': true }, api);

    expect(calls).to.eql([
      ['prepPkg'],
    ]);
  });

  const lanes: { label: string; flags: MainArgs; ahead: boolean }[] = [
    { label: 'prep', flags: { 'prep-all': true }, ahead: false },
    { label: 'prep:ahead', flags: { 'prep-all': true, 'ahead-only': true }, ahead: true },
    { label: 'post-bump prep', flags: { 'prep-bump': true, 'prep-context': 'bump' }, ahead: true },
  ];
  for (const { label, flags, ahead } of lanes) {
    it(`${label} → refresh the pin before forwarding the count and filter to close-out`, async () => {
      const calls: unknown[] = [];
      const api = fakeLib({
        prep: (context) => {
          calls.push(['prep', context]);
          return Promise.resolve(2);
        },
        prepCiDeno: () => {
          calls.push(['prepCiDeno']);
          return Promise.resolve();
        },
        invoke: ({ args }) => {
          calls.push(args);
          return Promise.resolve(status(0));
        },
      });
      await run(flags, api);
      const child = ['run', '-P=dev', './-scripts/main.ts', '--prep-ci-final=2'];
      if (ahead) child.push('--ahead-only');
      expect(calls).to.eql([['prep', flags['prep-context']], ['prepCiDeno'], child]);
    });
  }

  it('CI child → keep the final summary and reuse the prepared graph even at zero modules', async () => {
    const calls: unknown[] = [];
    const api = fakeLib({
      prepCi: (options) => {
        calls.push(options);
        return Promise.resolve();
      },
    });

    await run({ 'prep-ci-final': 0, 'ahead-only': true }, api);

    expect(calls).to.eql([
      { versionFilter: 'ahead', prepared: 0, final: true, ensureGraph: false },
    ]);
  });

  it('CI child fails → preparation rejects', async () => {
    const api = fakeLib({ invoke: () => Promise.resolve(status(7)) });
    const error = await expectError(() => run({ 'prep-all': true }, api));
    expect(error.message).to.equal('CI workflow preparation failed (exit 7).');
  });

  it('--prep-ci does not invent a final workspace prep close-out', async () => {
    const calls: unknown[] = [];
    const api = fakeLib({
      prepCi: (options) => {
        calls.push(['prepCi', options]);
        return Promise.resolve();
      },
    });

    await run({ 'prep-ci': true }, api);

    expect(calls).to.eql([
      ['prepCi', { versionFilter: 'all' }],
    ]);
  });

  it('--test runs root script specs before workspace module tests', async () => {
    const calls: unknown[] = [];
    const api = fakeLib({
      test: () => {
        calls.push(['test']);
        return Promise.resolve();
      },
    });

    await run({ test: true }, api);

    expect(calls).to.eql([
      ['test'],
    ]);
  });
});

function fakeLib(override: Partial<ReturnType<typeof baseLib>> = {}) {
  return { ...baseLib(), ...override };
}

function baseLib() {
  return {
    dry: async () => {},
    test: async () => {},
    info: async () => {},
    clean: async () => {},
    lint: async () => {},
    bump: () => Promise.resolve(),
    prep: (_context?: unknown) => Promise.resolve(0),
    prepPkg: async () => {},
    prepCi: async (_options?: unknown) => {},
    prepCiDeno: async () => {},
    invoke: (_args: t.Process.InvokeArgs) => Promise.resolve(status(0)),
  } as const;
}

function status(code: number): t.Process.InheritOutput {
  return { code, success: code === 0, signal: null };
}
