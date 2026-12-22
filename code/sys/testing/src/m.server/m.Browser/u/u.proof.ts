import { Env, Fs, Is, Process, type t, Testing } from './common.ts';
import { loadProofEnv } from './u.proof.env.ts';

const BUNDLE = 'page.js';
const HTML =
  `<!doctype html><link rel="icon" href="data:,"><script type="module" src="/${BUNDLE}"></script>`;

type TaskIO = Pick<typeof Process, 'capture' | 'inherit'> & {
  readonly env: typeof Env.load;
};

/** Bundle in the launcher, then grant just the admitted executable to the test process. */
export async function runProof(
  task: t.Browser.Proof.Task,
  admission: Pick<t.Browser.Executable.Lib, 'admit'>,
  io: TaskIO = { env: Env.load, capture: Process.capture, inherit: Process.inherit },
) {
  const { scratch, page, test } = task;
  assertTaskPath(scratch, './.tmp/');
  assertTaskPath(page, './src/');
  assertTaskPath(test, './src/');

  const root = Fs.resolve(scratch);
  await Fs.ensureDir(root);
  const dir = await Fs.Capability.Rooted.create({ root, create: false });
  if (dir.path !== root) throw new Error('Browser proof scratch must be canonical.');
  await checkScratch(root);

  const { env, chrome: input } = await loadProofEnv(io.env);
  const chrome = await admission.admit(input, { writableRoots: [root] });
  const cache = env.get('DENO_DIR');
  const cacheEnv: Record<string, string> = cache ? { DENO_DIR: cache } : {};
  const output = await io.capture({
    args: [
      'bundle',
      '--platform=browser',
      '--frozen',
      '--deny-import',
      '--node-modules-dir=manual',
      page,
    ],
    clearEnv: true,
    env: { ...cacheEnv, FORCE_COLOR: '0' },
    executionTimeout: 30_000,
    maxStdoutBytes: 2_000_000,
    maxStderrBytes: 100_000,
  });
  if (!output.success) {
    const status: string[] = [output.outcome];
    if (output.code !== null) status.push(`exit ${output.code}`);
    if (output.signal !== null) status.push(`signal ${output.signal}`);
    const stderr = output.text.stderr.trim();
    const message = `Could not prepare browser bundle for ${page}: ${status.join(', ')}`;
    const options = output.outcome === 'failed' || output.outcome === 'failed-to-start'
      ? { cause: output.error }
      : undefined;
    throw new Error(stderr ? `${message}\n${stderr}` : message, options);
  }
  if (output.stdoutTruncated || output.stderrTruncated || !output.stdout.length) {
    throw new Error(`Empty or truncated browser bundle output for ${page}.`);
  }

  // Atomic no-replace publication, including when another task raced our preflight.
  const { targets: [bundle] } = await dir.Target.admit([{ kind: 'file', path: BUNDLE }]);
  await dir.File.publish(bundle, output.stdout);
  const { code } = await io.inherit({
    clearEnv: true,
    env: { ...cacheEnv, TMPDIR: root },
    args: [
      'test',
      '--frozen',
      '--cached-only',
      '--no-prompt',
      '-P=test-browser',
      `--allow-read=${scratch},${chrome}`,
      `--allow-run=${chrome}`,
      '--trace-leaks',
      test,
      '--',
      chrome,
    ],
  });

  // Only the launcher sees the final status, including sanitizer and teardown failures.
  if (code === 0) {
    await checkScratch(root, BUNDLE);
    const removed = await Fs.remove(Fs.join(root, BUNDLE), { recursive: false });
    if (!removed) throw new Error(`Could not release browser bundle in ${scratch}.`);
  }
  return { code };
}

/** Serve only the published page and the consumer's fixture routes for one browser load. */
export async function loadProof(
  options: t.Browser.Proof.Page,
  browser: Pick<t.Browser.Lib, 'Executable' | 'load'>,
) {
  const { executablePath, handle, waitAfterLoad } = options;
  const env = await Env.load({ search: 'none' });
  const root = env.get('TMPDIR');
  const chrome = await browser.Executable.admit(executablePath, { writableRoots: [root] });
  const { data, error } = await Fs.readText(Fs.join(root, BUNDLE));
  if (!data) throw new Error('Missing prepared browser bundle.', { cause: error });

  await using cleanup = new AsyncDisposableStack();
  const server = Testing.Http.server((req) => {
    const { pathname } = new URL(req.url);
    if (req.method === 'GET' && pathname === '/') {
      return new Response(HTML, { headers: { 'content-type': 'text/html; charset=utf-8' } });
    }
    if (req.method === 'GET' && pathname === `/${BUNDLE}`) {
      return new Response(data, { headers: { 'content-type': 'text/javascript' } });
    }
    return handle(req, origin);
  });
  cleanup.defer(() => server.dispose());
  const origin = server.url.toURL().origin;
  return await browser.load(origin, { executablePath: chrome, waitAfterLoad });
}

/**
 * Helpers:
 */
/** Single module-relative operands only: never flags, globs or permission lists. */
function assertTaskPath(path: string, prefix: string) {
  if (!Is.str(path) || !path.startsWith(prefix)) {
    throw new TypeError(`Expected a path under ${prefix}`);
  }
  for (const part of path.slice(prefix.length).split('/')) {
    if (!/^[\w-][\w.-]*$/.test(part)) throw new TypeError(`Invalid browser proof path: ${path}`);
  }
}

async function checkScratch(root: string, expected?: string) {
  for await (const entry of Fs.walk(root, { maxDepth: 1, includeSymlinks: true })) {
    if (entry.path === root) continue;
    if (entry.name === expected && entry.isFile && !entry.isSymlink) continue;
    throw new Error(`Inspect retained browser proof evidence in ${root} before retrying.`);
  }
}
