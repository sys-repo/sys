import { Is, type t } from './common.ts';
import { validateChromeExecutable } from './u/u.chrome.executable.ts';

/** Executable path admission for trusted browser-proof orchestration. */
export const Executable: t.Browser.Executable.Lib = Object.freeze({
  admit(input: unknown, options: t.Browser.Executable.Options) {
    if (!Is.record(options) || !Is.array(options.writableRoots)) {
      return Promise.reject(
        new TypeError('Browser.Executable.admit requires an explicit writableRoots array.'),
      );
    }
    const writableRoots = Object.freeze([...options.writableRoots]);
    return validateChromeExecutable(input, { writableRoots });
  },
});
