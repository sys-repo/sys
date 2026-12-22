/**
 * @module
 * CLI entrypoints for workspace tooling.
 */
import { Process, type t } from './common.ts';
import { run } from './m.run.ts';

/**
 * CLI runtime surface for dispatching workspace commands.
 */
export const WorkspaceCli: t.WorkspaceCli.Lib = Object.freeze({ run });

/** Run the package or CLI entry without treating a workspace result as an exit code. */
export function main() {
  return Process.main(async (argv) => {
    await WorkspaceCli.run({ argv });
  });
}
