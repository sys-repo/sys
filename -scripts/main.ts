import { Workspace } from '@sys/workspace';
import { Args, Num, Process, type t } from './common.ts';

import { main as clean } from './task.clean.ts';
import { main as dry } from './task.dry.ts';
import { main as info } from './task.info.ts';
import { main as lint } from './task.lint.ts';
import { main as prepCiDeno } from './task.prep.ci.deno.ts';
import { main as prepCi } from './task.prep.ci.ts';
import { type CommitContext, main as prep, syncPackageMetadata } from './task.prep.ts';
import { main as test } from './task.test.ts';
import { bumpPolicy } from './task.bump.policy.ts';

export type MainArgs = {
  dry?: boolean;
  test?: boolean;
  info?: boolean;
  clean?: boolean;
  lint?: boolean;
  bump?: boolean;
  prep?: boolean;
  'prep-all'?: boolean;
  'prep-bump'?: boolean;
  'prep-pkg'?: boolean;
  'prep-ci'?: boolean;
  'prep-ci-deno'?: boolean;
  'prep-ci-final'?: number;
  'ahead-only'?: boolean;
  'prep-context'?: CommitContext;
  tmpl?: boolean;
};

type Lib = {
  readonly dry: typeof dry;
  readonly test: typeof test;
  readonly info: typeof info;
  readonly clean: typeof clean;
  readonly lint: typeof lint;
  readonly bump: () => Promise<unknown>;
  readonly prep: (context?: CommitContext) => Promise<number>;
  readonly prepPkg: () => Promise<unknown>;
  readonly prepCi: typeof prepCi;
  readonly prepCiDeno: typeof prepCiDeno;
  readonly invoke: t.Process.Lib['inherit'];
};

const lib: Lib = {
  dry,
  test,
  info,
  clean,
  lint,
  bump: () => Workspace.Bump.run({ cwd: Deno.cwd(), policy: bumpPolicy() }),
  prep,
  prepPkg: syncPackageMetadata,
  prepCi,
  prepCiDeno,
  invoke: Process.inherit,
} as const;

export async function run(argv: MainArgs, api: Lib = lib) {
  // CI:
  if (argv.dry) await api.dry();
  if (argv.test) await api.test();
  if (argv.info) await api.info();

  // Maintenance:
  if (argv.clean) await api.clean();
  if (argv.lint) await api.lint();
  if (argv.bump) await api.bump();
  if (argv.prep) await api.prep(argv['prep-context']);
  if (argv['prep-pkg']) await api.prepPkg();
  if (argv['prep-bump'] || argv['prep-all']) {
    const prepared = await api.prep(argv['prep-context']);
    await api.prepCiDeno();

    // The parent has already imported the pin. Render in a new process after rewriting it.
    const args = ['run', '-P=dev', './-scripts/main.ts', `--prep-ci-final=${prepared}`];
    if (argv['prep-bump'] || argv['ahead-only']) args.push('--ahead-only');
    const result = await api.invoke({ args });
    if (!result.success) {
      const status = result.signal ?? `exit ${result.code}`;
      throw new Error(`CI workflow preparation failed (${status}).`);
    }
  }
  const versionFilter = argv['ahead-only'] ? 'ahead' : 'all';
  const prepared = argv['prep-ci-final'];
  if (argv['prep-ci']) {
    await api.prepCi({ versionFilter });
  } else if (prepared !== undefined) {
    // Only the parent that already prepared the workspace uses this close-out lane.
    if (!Num.Is.safeInt(prepared) || prepared < 0) {
      throw new Error('--prep-ci-final requires a non-negative module count.');
    }
    await api.prepCi({ versionFilter, prepared, final: true, ensureGraph: false });
  }
  if (argv['prep-ci-deno']) await api.prepCiDeno();
}

/**
 * Main entry:
 */
if (import.meta.main) {
  const argv = Args.parse<MainArgs>(Deno.args, {
    boolean: [
      'dry',
      'test',
      'info',
      'clean',
      'lint',
      'bump',
      'prep',
      'prep-all',
      'prep-bump',
      'prep-pkg',
      'prep-ci',
      'prep-ci-deno',
      'ahead-only',
      'tmpl',
    ],
  });
  await run(argv);
  Deno.exit(0);
}
