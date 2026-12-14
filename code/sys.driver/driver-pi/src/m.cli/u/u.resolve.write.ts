import { Arr, type t } from '../common.ts';

export function resolveWrite(
  cwd: t.StringDir,
  extra: readonly t.StringPath[],
  tempArtifactRoots: readonly t.StringPath[],
) {
  return Arr.uniq([cwd, ...extra, ...tempArtifactRoots]);
}
