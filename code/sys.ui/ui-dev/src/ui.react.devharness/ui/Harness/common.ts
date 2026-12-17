import { Pkg, pkg } from '../common.ts';

export * from '../common.ts';

const name = 'Harness';
export const D = {
  name,
  displayName: Pkg.toString(pkg, name, false),
  dockWidth: 950,
} as const;
