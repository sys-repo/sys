import { Process } from '@sys/process/process';
import { runReleaseRuntime } from './u.test.release.ts';

await Process.main((argv) => {
  if (argv.length) throw new TypeError('Release runtime proof accepts no arguments.');
  return runReleaseRuntime();
});
