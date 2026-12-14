/**
 * @module
 * Reverse proxy with exact method-and-path routes, prefix mounts, and root fallback.
 *
 * An exact route forwards a nonempty query string to its fixed target. A bare `?` is omitted.
 */
export { HttpProxy } from './m/m.HttpProxy.ts';

if (import.meta.main) {
  const { cli } = await import('./m.cli/mod.ts');
  const { Fs } = await import('./common.ts');
  Deno.exit(await cli(Fs.cwd('process'), Deno.args));
}
