import type { t } from '../common.ts';
import { Script } from '../m/m.Script.ts';
import { sh } from './u.sh.ts';

/**
 * Runs a multiline shell script with sane defaults
 * for strictness and output control.
 */
export const run: t.Process.Lib['run'] = async (script, opts = {}) => {
  const clean = Script.tight`${script}`;
  return sh(opts).run(clean);
};
