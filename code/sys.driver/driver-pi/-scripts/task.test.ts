// Like the release launchers, the suite router needs only the process and path owners.
import { Path } from '@sys/fs/path';
import { Process } from '@sys/process/process';
import { Obj } from '@sys/std/obj';

const cwd = Path.fromFileUrl(new URL('../', import.meta.url));
const profileProofs = ['test:profiles:process', 'test:profiles:permissions'] as const;
const suites = {
  all: [
    'test:unit',
    'test:reset:process',
    ...profileProofs,
    'test:evidence:authority',
    'test:preview:real',
  ],
  profiles: ['test:profiles:unit', ...profileProofs],
  release: [
    'test:release:local:evidence:process',
    'test:release:local:runtime',
    'test:release:local:browser:frozen',
  ],
} as const;

/** Run leaves in order; like the former shell chains, only the final leaf receives trailing args. */
export async function runSuite(input: readonly string[], run = Process.inheritSequence) {
  const [name, ...tail] = input;
  if (!Obj.hasOwn(suites, name)) throw new TypeError(`Unknown test suite: ${name}`);
  const tasks = suites[name as keyof typeof suites];
  return await run(tasks.map((task, index) => ({
    cmd: 'deno',
    cwd,
    args: ['task', task, ...(index === tasks.length - 1 ? tail : [])],
    clearEnv: false,
  })));
}

if (import.meta.main) Deno.exitCode = await runSuite(Deno.args);
