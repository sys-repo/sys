import { Fs, JsonFile, type t } from './common.ts';
import { GraphHash } from './m.Hash.ts';
import { defaultDoc } from './u.defaultDoc.ts';
import { parseSnapshot } from './u.parse.ts';

export const read: t.WorkspaceGraph.Snapshot.Lib['read'] = async (path) => {
  if (!(await Fs.exists(path))) return undefined;

  const initial = defaultDoc();
  const file = await JsonFile.get<t.WorkspaceGraph.Snapshot.Doc>(path, initial);
  const snapshot = parseSnapshot(file.current);
  if (!snapshot) return undefined;

  const { digest } = GraphHash.snapshot(snapshot.graph);
  return digest === snapshot['.meta'].hash['/graph'] ? snapshot : undefined;
};
