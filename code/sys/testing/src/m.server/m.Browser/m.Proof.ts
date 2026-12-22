import type { t } from './common.ts';
import { Executable } from './m.Executable.ts';
import { load } from './m.Load.ts';
import { loadProof, runProof } from './u/u.proof.ts';

/** One package-owned page, prepared and tested under separate permissions. */
export const Proof: t.Browser.Proof.Lib = Object.freeze({
  /** Bundle the page and run its test, retaining evidence on failure. */
  run: (options: t.Browser.Proof.Task) => runProof(options, Executable),
  /** Serve the prepared page and fixture routes for one isolated load. */
  load: (options: t.Browser.Proof.Page) => loadProof(options, { Executable, load }),
});
