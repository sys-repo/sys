import { describe, expect, expectError, it } from '../../-test.ts';
import { run } from '../../../../-scripts/task.browser.chrome.ts';

const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const tests = './src/m.server/m.Browser/-test';

describe('Testing Chrome launcher', () => {
  it('unexpected arguments → rejects before reading the environment or starting admission', async () => {
    const error = await expectError(() =>
      run(['--allow-run'], {
        env: () => expect.fail('Unexpected environment read.'),
        inherit: () => expect.fail('Unexpected subprocess.'),
      })
    );
    expect(error).to.be.instanceOf(TypeError);
  });

  it('failed admission → returns its status without starting the proof', async () => {
    const { code, calls } = await launch(7);
    expect(code).to.eql(7);
    expect(calls).to.eql([admission]);
  });

  it('successful admission → hands one path to the isolated proof and returns its status', async () => {
    const { code, calls } = await launch(0);
    expect(code).to.eql(9);
    expect(calls).to.eql([
      admission,
      {
        clearEnv: true,
        env: { DENO_DIR: 'cache', TMPDIR: './.tmp/browser-proof' },
        args: [
          'test',
          '--no-prompt',
          '-P=test-browser-chrome',
          `--allow-run=${chrome}`,
          '--trace-leaks',
          `${tests}/-chrome.authority.process.test.ts`,
          `${tests}/-m.Browser.load.test.ts`,
          `${tests}/-m.Browser.ServiceWorker.test.ts`,
          '--',
          `--chrome-executable=${chrome}`,
        ],
      },
    ]);
  });
});

const admission = {
  clearEnv: true,
  env: { DENO_DIR: 'cache', CHROME_BIN: chrome },
  args: ['task', 'test:browser:admit'],
};

async function launch(admissionCode: number) {
  const calls: unknown[] = [];
  const vars: Record<string, string> = admission.env;
  const code = await run([], {
    env(options) {
      expect(options).to.eql({ search: 'none' });
      return Promise.resolve({ get: (key) => vars[key], has: (key) => key in vars });
    },
    inherit(command) {
      calls.push(command);
      const code = calls.length === 1 ? admissionCode : 9;
      return Promise.resolve({ code, success: code === 0, signal: null });
    },
  });
  return { code, calls };
}
