import { Pkg, pkg } from '../common.ts';

export * from '../common.ts';
export { Button } from '../Button/mod.ts';
export { ButtonGlyph } from '../Button/ui.Glyph.tsx';

/**
 * Constants:
 */
const name = 'Buttons.Disclosure';
export const D = {
  name,
  displayName: Pkg.toString(pkg, name, false),
  size: 22,
  duration: 200,
} as const;
