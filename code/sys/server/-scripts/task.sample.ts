import { DenoTask } from '@sys/driver-deno/runtime';
import { Process } from '@sys/process/process';

await Process.main(async (argv) => {
  await DenoTask.Menu.main({ cwd: '.', argv, title: '@sys/server', include: ['sample:*'] });
});
