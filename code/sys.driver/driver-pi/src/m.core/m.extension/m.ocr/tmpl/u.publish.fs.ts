import { Is, lstat, Path, realPath, Rooted } from './common.ts';
import type { OcrPolicy } from './t.ts';
import { checkWork } from './u.receipt.ts';
import { toErrorMessage } from './u.result.ts';

export const EXPORT_BYTES = 128 * 1024 * 1024;
export type Entry = { path: string; bytes: Uint8Array };

/** Count accepted content bytes, not peak memory. The renderer also gets the remaining cap. */
export function bundleContent() {
  const entries: Entry[] = [];
  let remaining = EXPORT_BYTES;
  return {
    entries,
    get remaining() { return remaining; },
    append(path: string, bytes: Uint8Array) {
      if (bytes.length > remaining) throw new Error('Aggregate PDF export byte limit exceeded.');
      remaining -= bytes.length;
      entries.push({ path, bytes });
    },
  };
}

type Root = Awaited<ReturnType<typeof Rooted.create>>;
type Stage = Awaited<ReturnType<Root['Stage']['create']>>;

export function resolveArg(cwd: string, path: string) {
  if (!Is.str(path) || !path || path.length > 4096 || path.startsWith('~') ||
    path.split('/').some((part) => part !== part.trim()) ||
    /[\u0000-\u001f\u007f\\*?{}\[\]]/u.test(path) || path.split('/').includes('..')) {
    throw new Error('Provide one exact path without edge whitespace, traversal, globs or control characters.');
  }
  return Path.resolve(cwd, path);
}

/** Validate lexical and canonical names before granting Rooted authority over this existing directory. */
export async function destination(policy: OcrPolicy, dir: string) {
  const pub = policy.publication;
  const grant = pub?.writeRoots.find((root) => Path.Is.within(root, dir));
  if (!grant || !pub) throw new Error('Destination requires a configured writable directory.');
  protect(dir, pub.protectedRoots);
  let current = dir;
  while (true) {
    const info = await lstat(current);
    if (!info?.isDirectory || info.isSymlink) throw new Error('Destination requires existing non-symlink directories.');
    if (current === grant) break;
    current = Path.dirname(current);
  }
  const root = await realPath(grant);
  const canonical = await realPath(dir);
  if (!Path.Is.within(root, canonical)) throw new Error('Destination escaped its writable root.');
  protect(canonical, pub.protectedRoots);
  return canonical;
}

export function protect(path: string, protectedRoots: readonly string[]) {
  const folded = path.normalize('NFC').toLowerCase();
  if (folded.split(/[\\/]/).some((part) => part === '.git' || part === '.pi' || part.startsWith('.sys.rooted')) ||
    protectedRoots.some((root) => Path.Is.within(root.normalize('NFC').toLowerCase(), folded))) {
    throw new Error('Refusing a protected control/runtime path.');
  }
}

export async function requireAbsent(path: string) {
  if (await lstat(path)) throw new Error(`Destination occupied: ${path}; existing files have not been replaced.`);
}

export async function publishFile(
  dir: string, name: string, bytes: Uint8Array, until?: AbortSignal,
  create = Rooted.create,
) {
  const path = Path.join(dir, name);
  try {
    const root = await create({ root: dir, create: false, until });
    const { targets: [target] } = await root.Target.admit([{ path: name, kind: 'file' }], { until });
    await root.File.publish(target, bytes, { until });
  } catch (error) {
    throw publicationError(path, error);
  }
}

export async function publishTree(
  dir: string, name: string, entries: Entry[], deadline: number, until: AbortSignal,
  create = Rooted.create,
) {
  const path = Path.join(dir, name);
  let owned: { root: Root; stage: Stage } | undefined;
  let result: Awaited<ReturnType<Root['Stage']['promote']>>;
  try {
    const root = await create({ root: dir, create: false, until });
    const { targets: [target] } = await root.Target.admit([{ path: name, kind: 'directory' }], { until });
    const stage = await root.Stage.create({ until });
    owned = { root, stage };
    await stage.writer.writeTree([
      { kind: 'directory', path: 'pages' },
      ...entries.map(({ path, bytes }) => ({ kind: 'file' as const, path, expectedBytes: bytes.length, content: chunks(bytes) })),
    ], {
      maxEntries: entries.length + 1, maxPathBytes: 128, maxPathDepth: 2,
      maxFileBytes: EXPORT_BYTES, maxTreeBytes: EXPORT_BYTES, timeout: Math.max(0, deadline - Date.now()), until,
    });
    checkWork(deadline, until);
    // promote owns the exclusive cooperating-writer lease and refuses an occupied target.
    result = await root.Stage.promote(stage, target, { until });
  } catch (error) {
    const cleanup = owned && !needsReconciliation(error) ? await discard(owned.root, owned.stage) : '';
    throw publicationError(path, error, cleanup);
  }
  if (result.kind === 'occupied') throw new Error(`Bundle occupied: ${path}; not replaced.${cleanupText(result.cleanupError)}`);
  return cleanupText(result.cleanupError);
}

async function* chunks(bytes: Uint8Array) {
  for (let i = 0; i < bytes.length; i += 65536) yield bytes.subarray(i, i + 65536);
}

async function discard(root: Root, stage: Stage) {
  try {
    await root.Stage.discard(stage);
    return '';
  } catch (error) {
    return cleanupText(error);
  }
}

function needsReconciliation(error: unknown) {
  return Rooted.Is.failure(error) && error.committed &&
    (error.operation === 'promote-stage' || error.operation === 'publish-file');
}

function publicationError(path: string, error: unknown, discardWarning = '') {
  const state = needsReconciliation(error)
    ? 'Publication uncertain; inspect the destination and private files before retrying'
    : 'Not published';
  const cleanup = Rooted.Is.failure(error) ? cleanupText(error.cleanupError) : '';
  return new Error(`${state}: ${path}. ${toErrorMessage(error)}${cleanup}${discardWarning}`, { cause: error });
}

function cleanupText(error: unknown) {
  return error ? ` Cleanup needs attention: ${toErrorMessage(error)}` : '';
}
