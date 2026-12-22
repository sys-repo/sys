import { Process } from '@sys/process/process';
import { runFrozenBrowser } from './u.test.release.ts';

await Process.main((argv) => {
  if (argv.length) throw new TypeError('Frozen browser proof accepts no arguments.');
  return runFrozenBrowser();
});
