import { Env, Fs } from '@sys/fs';
import { Process } from '@sys/process';
import { Browser } from '@sys/testing/server';

// CHROME_BIN is trusted task input. Only the proof child may launch that executable.
const env = await Env.load({ search: 'none' });
const scratch = './.tmp/dom-browser';
const root = Fs.resolve(scratch);
await Fs.ensureDir(root);
const dir = await Fs.Capability.Rooted.create({ root, create: false });
if (dir.path !== root) throw new Error('DOM browser scratch must be canonical.');
const chrome = await Browser.Executable.admit(env.get('CHROME_BIN'), { writableRoots: [root] });
const cache = env.get('DENO_DIR');
const cacheEnv: Record<string, string> = cache ? { DENO_DIR: cache } : {};

const page = await Process.capture({
  args: [
    'bundle',
    '--platform=browser',
    '--frozen',
    '--deny-import',
    '--node-modules-dir=manual',
    './src/m.Dom/-test.browser/page.ts',
  ],
  clearEnv: true,
  env: { ...cacheEnv, FORCE_COLOR: '0' },
  executionTimeout: 30_000,
  maxStdoutBytes: 2_000_000,
  maxStderrBytes: 100_000,
});
if (!page.success || page.stdoutTruncated || page.stderrTruncated) {
  throw new Error(`DOM browser bundle failed: ${page.text.stderr.trim()}`);
}

// Publish once. A failed proof retains its bundle rather than silently replacing evidence.
const { targets: [bundle] } = await dir.Target.admit([{ kind: 'file', path: 'page.js' }]);
await dir.File.publish(bundle, page.stdout);
const proof = await Process.inherit({
  clearEnv: true,
  env: { ...cacheEnv, TMPDIR: root, DOM_TEST_CHROME: chrome },
  args: [
    'test',
    '--frozen',
    '--cached-only',
    '--no-prompt',
    '-P=test-browser',
    `--allow-read=${scratch},${chrome}`,
    `--allow-run=${chrome}`,
    '--trace-leaks',
    './src/m.Dom/-test.browser/-activeElement.ts',
    '--',
  ],
});
if (proof.code !== 0) throw new Error(`DOM browser proof failed (${proof.code}).`);
const removed = await Fs.remove(Fs.join(root, 'page.js'), { recursive: false });
if (!removed) throw new Error('Could not remove the DOM browser bundle.');
