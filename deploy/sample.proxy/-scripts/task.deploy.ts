import { DenoDeploy } from '@sys/driver-deno/cloud';
import { Env } from '@sys/fs';
import { Process } from '@sys/process/process';
import { Args } from '@sys/std/args';

await Process.main(async (argv) => {
  const env = await Env.load({ search: 'upward' });
  const args = Args.parse(argv, {
    boolean: ['prod', 'production'],
    alias: { production: 'prod' },
  });

  const deployment = DenoDeploy.pipeline({
    pkgDir: new URL('..', import.meta.url).pathname,
    autoCreate: true,
    config: {
      app: 'sample-proxy',
      org: env.get('DENO_DEPLOY_ORG'),
      token: env.get('DENO_DEPLOY_TOKEN'),
      prod: args.prod === true,
    },
  });
  const reporter = DenoDeploy.Fmt.listen(deployment);

  try {
    await deployment.run();
  } finally {
    reporter.dispose();
  }
});
