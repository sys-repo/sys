import { Pkg, pkg } from '../common.ts';

export * from '../common.ts';

const name = 'Panel.Debug';
export const D = { name, displayName: Pkg.toString(pkg, name, false) } as const;
