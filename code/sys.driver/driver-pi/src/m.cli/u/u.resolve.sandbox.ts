import { Arr, type t } from '../common.ts';
import { PiEnv } from './u.env.ts';
import { type PermissionScope, resolvePermissionScope } from './u.args.ts';
import {
  isAncestorDiscoveryRead,
  toAncestorDiscoveryReadScope,
} from './u.ancestor.discovery.read.ts';
import { runtimeRoot } from './u.runtime.ts';

const SHELLS = new Set(['/bin/bash', '/bin/sh', '/bin/zsh']);

export async function resolveSandbox(args: {
  cwd: t.PiCli.Cwd;
  read?: readonly t.StringPath[];
  write?: readonly t.StringPath[];
  allowAll?: boolean;
  context?: t.PiCli.SandboxSummary['context'];
}): Promise<{ scope: PermissionScope; summary: t.PiCli.SandboxSummary }> {
  const root = runtimeRoot(args.cwd);
  const scope = await resolvePermissionScope({
    root,
    read: [...(args.read ?? []), ...toAncestorDiscoveryReadScope(args.cwd)],
    write: args.write,
    allowAll: args.allowAll,
  });
  return {
    scope,
    summary: {
      permissions: scope.allowAll ? 'allow-all' : 'scoped',
      cwd: args.cwd,
      read: toReadScope(args.cwd, root, scope),
      write: toWriteScope(root, scope.write, scope.tempArtifactRoots),
      context: toContext(args.context),
    },
  };
}

function toReadScope(
  cwd: t.PiCli.Cwd,
  root: t.StringDir,
  scope: PermissionScope,
): t.PiCli.SandboxSummary.Scope {
  const groups = new Set<string>(['cwd']);
  const detail: t.StringPath[] = [];

  for (const path of scope.read) {
    if (path === root) continue;

    if (isRuntimeRead(scope, path) || isAncestorDiscoveryRead(cwd, path)) {
      groups.add('runtime');
      detail.push(path);
      continue;
    }

    groups.add('extra');
    detail.push(path);
  }

  return {
    summary: [...groups],
    detail: detail.length > 0 ? detail : undefined,
  };
}

function toContext(
  input?: t.PiCli.SandboxSummary['context'],
): t.PiCli.SandboxSummary['context'] {
  return { include: Arr.uniq(input?.include ?? []) };
}

function toWriteScope(
  cwd: t.StringDir,
  paths: readonly t.StringPath[],
  tempArtifactRoots: readonly t.StringPath[],
): t.PiCli.SandboxSummary.Scope {
  const groups = new Set<string>(['cwd']);
  const detail: t.StringPath[] = [];

  for (const path of Arr.uniq(paths)) {
    if (path === cwd) continue;
    if (isTempArtifactPath(path, tempArtifactRoots)) groups.add('temp');
    else groups.add('extra');
    detail.push(path);
  }

  return {
    summary: [...groups],
    detail: detail.length > 0 ? detail : undefined,
  };
}

function isRuntimeRead(scope: PermissionScope, path: t.StringPath) {
  return (
    path === scope.ffi ||
    path === PiEnv.toShellPath() ||
    SHELLS.has(path) ||
    isTempArtifactPath(path, scope.tempArtifactRoots)
  );
}

function isTempArtifactPath(path: t.StringPath, roots: readonly t.StringPath[]) {
  return roots.some((root) => path === root || path.startsWith(`${root}/`));
}
