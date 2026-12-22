/**
 * @module
 * CLI helpers for upgrading the locally installed
 * `@sys/tools` module itself (self:reflective).
 */
import { Fs, Process } from './common.ts';
import { cli } from './m.cli.ts';
/**
 * Run the self-upgrade CLI.
 */
export { cli };

/**
 * Library:
 */
export { UpgradeTools } from './m.Upgrade.ts';

/**
 * CLI entry-point:
 */
if (import.meta.main) {
  await Process.main(async (argv) => {
    await cli(Fs.cwd('terminal'), argv);
  });
}
