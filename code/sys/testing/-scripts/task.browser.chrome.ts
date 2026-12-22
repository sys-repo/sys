import { Env, Process } from './common.ts';
import { loadProofEnv } from '../src/m.server/m.Browser/u/u.proof.env.ts';

if (import.meta.main) await Process.main(run);

/** Grant the proof exactly the path checked by the no-run admission task. */
export async function run(argv: string[], io = { env: Env.load, inherit: Process.inherit }) {
  if (argv.length) throw new TypeError('Browser Chrome launcher accepts no arguments.');

  const { env, chrome } = await loadProofEnv(io.env);
  const cache = env.get('DENO_DIR');
  const cacheEnv: Record<string, string> = cache ? { DENO_DIR: cache } : {};
  const admission = await io.inherit({
    clearEnv: true,
    env: { ...cacheEnv, CHROME_BIN: chrome },
    args: ['task', 'test:browser:admit'],
  });
  if (admission.code !== 0) return admission.code;

  const tests = './src/m.server/m.Browser/-test';
  const proof = await io.inherit({
    clearEnv: true,
    env: { ...cacheEnv, TMPDIR: './.tmp/browser-proof' },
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
  });
  return proof.code;
}
