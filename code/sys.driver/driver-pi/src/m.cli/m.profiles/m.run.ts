import type { t } from './common.ts';
import { runPrepared } from '../m.run.ts';
import { resolveRun } from './u/u.resolve.run.ts';

export const run: t.PiCliProfiles.Lib['run'] = async (input) => {
  const resolved = await resolveRun(input);
  return await runPrepared(resolved);
};
