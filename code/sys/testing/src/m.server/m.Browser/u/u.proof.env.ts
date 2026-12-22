import { Env } from './common.ts';

/** Read the launcher's selection, not a project file. The path still requires admission. */
export async function loadProofEnv(load = Env.load) {
  const env = await load({ search: 'none' });
  const chrome = env.get('CHROME_BIN');
  if (!chrome) {
    throw new TypeError(
      'Set CHROME_BIN to the canonical absolute path of a trusted Chrome executable before starting the browser proof.',
    );
  }
  return { env, chrome };
}
