/**
 * @module
 * Crypto CLI tools.
 */
import { Fs } from './common.ts';
import { cli } from './m.cli.ts';
import { toolMain } from '../u.root/u.upgradeAdvisory.ts';
export { cli };

/**
 * CLI entry-point:
 */
if (import.meta.main) await toolMain((argv) => cli(Fs.cwd('terminal'), argv));
