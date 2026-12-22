/**
 * @module CRDT sync-server.
 */
import { Process } from '@sys/process/process';
import { Server } from '../m.server/mod.ts';
import { Args, Str, type t } from './common.ts';

export * from '../m.server/mod.ts';

/**
 * @module
 * Command-line entrypoint for starting an HTTP server.
 *
 * ```bash
 * deno run jsr:@sys/driver-automerge/ws
 * deno run jsr:@sys/driver-automerge/ws --port=3030 --dir=.tmp/sync.crdt --host=0.0.0.0
 * ```
 */
if (import.meta.main) {
  await Process.main(async (argv) => {
    const { port, dir, host, silent } = Args.parse<t.SyncServer.Args>(argv, {
      default: { port: 3030 },
    });
    console.info(Str.SPACE);
    await Server.ws({ port, dir, host, silent });
  });
}
