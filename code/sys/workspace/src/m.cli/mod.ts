/**
 * @module
 * CLI entrypoints for workspace tooling.
 */
import { main, WorkspaceCli } from './m.Cli.ts';

export { WorkspaceCli };

/**
 * Main entry:
 */
if (import.meta.main) await main();
