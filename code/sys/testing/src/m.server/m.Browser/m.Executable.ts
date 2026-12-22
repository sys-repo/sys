import { Is, type t } from './common.ts';
import { validateChromeExecutable } from './u/u.chrome.executable.ts';
import { loadProofEnv } from './u/u.proof.env.ts';

/** Executable path admission for trusted browser-proof orchestration. */
export const Executable: t.Browser.Executable.Lib = Object.freeze({
  async admitFromEnv(options: t.Browser.Executable.Options) {
    const writableRoots = snapshotRoots(options);
    const { chrome } = await loadProofEnv();
    return await validateChromeExecutable(chrome, { writableRoots });
  },
  async admit(input: unknown, options: t.Browser.Executable.Options) {
    return await validateChromeExecutable(input, { writableRoots: snapshotRoots(options) });
  },
});

/** Snapshot the caller's complete write authority before the first await. */
function snapshotRoots(options: t.Browser.Executable.Options) {
  if (!Is.record(options) || !Is.array(options.writableRoots)) {
    throw new TypeError('Browser.Executable requires an explicit writableRoots array.');
  }
  return Object.freeze([...options.writableRoots]);
}
