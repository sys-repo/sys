/**
 * @module
 * Primitives and entrypoint surfaces for system server packages.
 */
export { pkg } from './pkg.ts';

/** Module types. */
export type * as t from './types.ts';

/**
 * Main entry:
 */
if (import.meta.main) {
  const { main } = await import('./m.cli/m.ServerCli.ts');
  await main();
}
