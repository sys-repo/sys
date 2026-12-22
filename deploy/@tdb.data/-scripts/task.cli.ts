import { Process } from '@sys/process/process';
import { SlugDataCli } from '@tdb/data/slug/cli';

const cwd = Deno.cwd();
await Process.main(async (argv) => {
  const result = await SlugDataCli.run({ cwd, argv, target: `${cwd}/public/data` });
  console.info(SlugDataCli.Fmt.result(result));
  console.info();
});
