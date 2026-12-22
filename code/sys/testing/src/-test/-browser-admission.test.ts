import { describe, expect, expectError, Fs, it } from '../-test.ts';
import type { Env } from '../m.server/m.Browser/common.ts';
import { run as launch } from '../../-scripts/task.browser.chrome.ts';
import { runProof } from '../m.server/m.Browser/u/u.proof.ts';
import { Browser } from '../m.server/mod.ts';

/** Launcher input errors must be testable without installing or starting Chrome. */
describe('Browser proof executable selection', () => {
  const admit = (input: unknown) => Browser.Executable.admit(input, { writableRoots: [] });

  it('both entry points require declared write authority before selection', async () => {
    const { admit, admitFromEnv } = Browser.Executable;
    const missing = undefined as never;
    await expectError(() => admitFromEnv(missing), 'explicit writableRoots array');
    await expectError(() => admit('', missing), 'explicit writableRoots array');
  });

  it('explicit path admission → never tells an isolated child to set CHROME_BIN', async () => {
    for (const input of [undefined, '']) {
      const error = await expectError(() => admit(input));
      expect(error).to.be.instanceOf(TypeError);
      expect(error.message).not.to.contain('CHROME_BIN');
    }
  });

  it('missing selection → same setup error before bundling or starting a subprocess', async () => {
    const missing = await expectError(() =>
      launch([], { env: selection(), inherit: () => expect.fail('Unexpected subprocess.') })
    );
    expect(missing.message).to.contain('Set CHROME_BIN');
    expect(missing.message).to.contain('canonical absolute path');
    const empty = await expectError(() => prepare(''));
    expect(empty.message).to.equal(missing.message);
  });

  it('select once → hand off the same path without leaking CHROME_BIN', async () => {
    const chrome = '/trusted/Chrome Browser';
    const calls: string[] = [];
    const code = await launch([], {
      env: selection(chrome),
      inherit({ args, env, clearEnv }) {
        expect(clearEnv).to.equal(true);
        calls.push(args[0]);
        if (args[0] === 'task') {
          expect(args[1]).to.equal('test:browser:admit');
          expect(env).to.eql({ CHROME_BIN: chrome });
        } else {
          expect(env).not.to.have.property('CHROME_BIN');
          const grants = args.filter((arg) => arg.startsWith('--allow-run'));
          expect(grants).to.eql([`--allow-run=${chrome}`]);
          expect(args.at(-1)).to.equal(`--chrome-executable=${chrome}`);
        }
        return Promise.resolve({ success: true, code: 0, signal: null });
      },
    });
    expect(code).to.equal(0);
    expect(calls).to.eql(['task', 'test']);
  });

  it('supplied but invalid → preserve the specific rejection without discovery', async () => {
    await expectError(() => prepare('relative/chrome'), 'normalized and absolute');
    await expectError(() => prepare('/chrome,/other'), 'forbidden permission-list character');
    await expectError(() => prepare('x'.repeat(4097)), 'bounded string');
  });
});

function selection(chrome?: string): typeof Env.load {
  let reads = 0;
  return (options) => {
    expect(options).to.eql({ search: 'none' });
    return Promise.resolve({
      get(key) {
        if (key === 'DENO_DIR') return '';
        expect(key).to.equal('CHROME_BIN');
        expect(++reads).to.equal(1);
        return chrome ?? '';
      },
      has: (key) => key === 'CHROME_BIN' && chrome !== undefined,
    });
  };
}

/** Exercise real package admission, but no bundle or subprocess is permitted here. */
async function prepare(chrome: string) {
  const scratch = `./.tmp/proof-input-${crypto.randomUUID()}`;
  const task = { scratch, page: './src/page.ts', test: './src/-proof.ts' };
  try {
    return await runProof(task, Browser.Executable, {
      env: selection(chrome),
      capture: () => expect.fail('Unexpected bundle preparation.'),
      inherit: () => expect.fail('Unexpected proof launch.'),
    });
  } finally {
    await Fs.remove(scratch);
  }
}
