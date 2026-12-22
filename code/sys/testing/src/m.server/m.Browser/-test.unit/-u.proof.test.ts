import { describe, expect, expectError, Fs, it } from '../../-test.ts';
import { Browser } from '../mod.ts';
import { runProof } from '../u/u.proof.ts';
import { readBrowserProofAuthority } from '../-test/u.browser.proof.ts';

const page = './src/fixture/page.ts';
const test = './src/fixture/-proof.ts';
const source = 'console.info("proof");';

describe('Browser.Proof task', () => {
  it('rejects flags, permission lists and escaping paths before preparation', async () => {
    const task = { scratch: './.tmp/proof', page, test };
    const invalid = [
      { scratch: './.tmp/proof,/other' },
      { scratch: './.tmp/../other' },
      { page: '--help' },
      { test: '--allow-run' },
      { test: './src/**/*.ts' },
    ];
    for (const input of invalid) {
      const error = await expectError(() => Browser.Proof.run({ ...task, ...input }));
      expect(error).to.be.instanceOf(TypeError);
    }
  });

  it('clean child exit → releases only the published bundle and permits another run', async () => {
    await fixture(async ({ run, bundle, root, chrome, scratch }) => {
      const inherit: IO['inherit'] = async ({ args, clearEnv, env }) => {
        expect((await Fs.readText(bundle)).data).to.eql(source);
        expect(clearEnv).to.eql(true);
        expect(env).to.eql({ DENO_DIR: 'cache', TMPDIR: root });
        expect(args).to.eql([
          'test',
          '--frozen',
          '--cached-only',
          '--no-prompt',
          '-P=test-browser',
          `--allow-read=${scratch},${chrome}`,
          `--allow-run=${chrome}`,
          '--trace-leaks',
          test,
          '--',
          chrome,
        ]);
        return { success: true, code: 0, signal: null };
      };
      for (let attempt = 1; attempt <= 2; attempt++) {
        const result = await run({ inherit });
        expect(result.code).to.eql(0);
        expect(await Fs.exists(bundle)).to.eql(false);
      }
    });
  });

  it('failed child → retains evidence and refuses a retry before bundling', async () => {
    await fixture(async ({ run, bundle }) => {
      const result = await run({
        inherit: () => Promise.resolve({ success: false, code: 7, signal: null }),
      });
      expect(result.code).to.eql(7);
      const capture = () => expect.fail('Unexpected bundle preparation.');
      await expectError(() => run({ capture }), 'retained browser proof evidence');
      expect((await Fs.readText(bundle)).data).to.eql(source);
    });
  });

  it('rejected child invocation → retains the published bundle', async () => {
    await fixture(async ({ run, bundle }) => {
      const cause = new Error('Proof invocation failed.');
      const inherit = () => Promise.reject(cause);
      const error = await expectError(() => run({ inherit }));
      expect(error).to.equal(cause);
      expect((await Fs.readText(bundle)).data).to.eql(source);
    });
  });

  it('failed preparation → preserves subprocess diagnostics without publishing or launching', async () => {
    await fixture(async ({ run, bundle }) => {
      const spawn = new Error('Could not start Deno.');
      const read = new Error('Could not read stdout.');
      const stop = new Error('Could not stop Deno.');
      const aggregate = new AggregateError([read, stop], 'Capture failed.');
      const captured = { ...output(), stdout: new Uint8Array(), text: { stdout: '', stderr: '' } };
      const failed = { ...captured, success: false } as const;
      const cases: {
        output: Awaited<ReturnType<IO['capture']>>;
        details: readonly string[];
        cause?: Error;
      }[] = [
        {
          output: {
            ...failed,
            outcome: 'failed-to-start',
            status: null,
            code: null,
            error: spawn,
          },
          details: ['failed-to-start'],
          cause: spawn,
        },
        {
          output: {
            ...failed,
            outcome: 'failed',
            status: null,
            code: null,
            termination: { reason: 'failure', actions: [], forceTimedOut: false },
            failures: [
              { phases: ['stdout:read'], error: read },
              { phases: ['termination'], error: stop },
            ],
            error: aggregate,
            stderr: new TextEncoder().encode('Bundle warning'),
            text: { stdout: '', stderr: 'Bundle warning' },
          },
          details: ['failed', 'Bundle warning'],
          cause: aggregate,
        },
        {
          output: { ...failed, code: 7, status: { success: false, code: 7, signal: null } },
          details: ['exited', 'exit 7'],
        },
        {
          output: {
            ...failed,
            code: 143,
            signal: 'SIGTERM',
            status: { success: false, code: 143, signal: 'SIGTERM' },
          },
          details: ['exited', 'exit 143', 'SIGTERM'],
        },
      ];
      for (const { output, details, cause } of cases) {
        const capture = () => Promise.resolve(output);
        const error = await expectError(() => run({ capture }));
        expect(error.cause).to.equal(cause);
        for (const detail of details) expect(error.message).to.contain(detail);
        expect(await Fs.exists(bundle)).to.eql(false);
      }
    });
  });

  it('unexpected residue → refuses cleanup even after a zero exit', async () => {
    await fixture(async ({ run, root, bundle }) => {
      const residue = Fs.join(root, '.residue');
      const inherit = async () => {
        await Fs.write(residue, 'inspect me', { throw: true });
        return { success: true, code: 0, signal: null };
      };
      await expectError(() => run({ inherit }), 'retained browser proof evidence');
      expect((await Fs.readText(residue)).data).to.eql('inspect me');
      expect((await Fs.readText(bundle)).data).to.eql(source);
    });
  });

  it('truncated output or a competing publication → never starts the proof', async () => {
    await fixture(async ({ run, bundle }) => {
      const capture = () => Promise.resolve({ ...output(), stdoutTruncated: true });
      await expectError(() => run({ capture }), 'truncated');
      expect(await Fs.exists(bundle)).to.eql(false);
      const error = await expectError(() =>
        run({
          async capture() {
            await Fs.write(bundle, 'competing proof', { throw: true });
            return output();
          },
        })
      );
      expect(Fs.Capability.Rooted.Is.failure(error)).to.eql(true);
      expect((await Fs.readText(bundle)).data).to.eql('competing proof');
    });
  });
});

type IO = NonNullable<Parameters<typeof runProof>[2]>;
type Fixture = {
  readonly scratch: string;
  readonly root: string;
  readonly bundle: string;
  readonly chrome: string;
  run(io: Partial<IO>): ReturnType<typeof runProof>;
};

/** Real admission and filesystem, no subprocess authority. */
async function fixture(fn: (fixture: Fixture) => Promise<void>) {
  const { executablePath: chrome } = await readBrowserProofAuthority();
  const scratch = `./.tmp/browser-proof/task-${crypto.randomUUID()}`;
  const root = Fs.resolve(scratch);
  const bundle = Fs.join(root, 'page.js');
  const vars: Record<string, string> = { CHROME_BIN: chrome, DENO_DIR: 'cache' };
  const io: IO = {
    env: () => Promise.resolve({ get: (key) => vars[key], has: (key) => key in vars }),
    capture({ clearEnv, env, args }) {
      expect(clearEnv).to.eql(true);
      expect(env).to.eql({ DENO_DIR: 'cache', FORCE_COLOR: '0' });
      expect(args).to.eql([
        'bundle',
        '--platform=browser',
        '--frozen',
        '--deny-import',
        '--node-modules-dir=manual',
        page,
      ]);
      return Promise.resolve(output());
    },
    inherit: () => expect.fail('Unexpected proof launch.'),
  };
  const run: Fixture['run'] = (overrides) =>
    runProof({ scratch, page, test }, Browser.Executable, { ...io, ...overrides });
  try {
    await fn({ scratch, root, bundle, chrome, run });
  } finally {
    await Fs.remove(root);
  }
}

function output() {
  const status = { success: true, code: 0, signal: null } as const;
  return {
    ...status,
    status,
    outcome: 'exited' as const,
    termination: { reason: null, actions: [] },
    stdout: new TextEncoder().encode(source),
    stderr: new Uint8Array(),
    stdoutTruncated: false,
    stderrTruncated: false,
    text: { stdout: source, stderr: '' },
  };
}
