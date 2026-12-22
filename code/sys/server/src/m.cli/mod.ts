/**
 * @module
 * Server package help/DSL CLI.
 */
import { main, ServerCli } from './m.ServerCli.ts';

export { ServerCli };

/**
 * Main entry:
 */
if (import.meta.main) await main();
