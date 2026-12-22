import { Is, type t } from '../common.ts';

/**
 * Run an entry point with the host arguments and apply its returned exit code.
 */
export const main: t.Process.Lib['main'] = async (run) => {
  const code = await run([...Deno.args]);
  if (Is.number(code)) Deno.exitCode = code;
};
