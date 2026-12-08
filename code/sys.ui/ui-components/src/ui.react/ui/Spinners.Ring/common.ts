import { Pkg, pkg } from '../common.ts';

export * from '../common.ts';

/**
 * Constants:
 */
const name = 'Spinner.Ring';
export const D = {
  name,
  displayName: Pkg.toString(pkg, name, false),
  geometry: { diameter: 22, thickness: 2.5 },
  mode: 'spin',
  arcPercent: 27,
  period: 900,
  trackOpacity: 0.22,
} as const;
export const STORAGE_KEY = { DEV: `dev:${D.displayName}` };
