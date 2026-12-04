import { Hash, Json, type t } from './common.ts';
import { cloneGraph } from './u.graph.ts';

/**
 * SHA-256 of compact UTF-8 JSON `{orderedPaths,edges:[{from,to}]}`, with fields
 * in that order and no trailing newline. Path and edge order are preserved;
 * snapshot metadata and file formatting are excluded.
 */
export const GraphHash = Object.freeze(
  {
    snapshot(graph: t.WorkspaceGraph.PersistedGraph) {
      const projection = cloneGraph(graph);
      const text = Json.stringify(projection, 0);
      return { graph: projection, digest: Hash.sha256(text) } as const;
    },
  } as const,
);
