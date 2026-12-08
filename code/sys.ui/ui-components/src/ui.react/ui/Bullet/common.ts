import { Pkg, pkg } from '../common.ts';
export * from '../common.ts';

/**
 * Constants:
 */
const name = 'Bullet';
export const DEFAULTS = {
  name,
  displayName: Pkg.toString(pkg, name, false),
  diameter: 8,
  colorTransition: 0,
  borderOpacity: { Light: 0.16, Dark: 0.22 },
  selected: false,
  filled: false,
} as const;
export const D = DEFAULTS;
