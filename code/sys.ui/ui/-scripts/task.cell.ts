import { CellCli } from '@sys/cell/cli';
import type { CellCli as CellCliTypes } from '@sys/cell/t';
import { Process } from '@sys/process/process';
import { pkg } from '../src/pkg.ts';

/** Builds a Cell start invocation with sys.ui-owned release provenance. */
export function startInput(args: readonly string[]): CellCliTypes.Input {
  return { argv: ['start', '.', ...args], pkg, versionLink: 'jsr' };
}

if (import.meta.main) {
  await Process.main(async (argv) => {
    const res = await CellCli.run(startInput(argv));
    if (res.kind === 'error' || res.kind === 'kill') return res.code;
  });
}
