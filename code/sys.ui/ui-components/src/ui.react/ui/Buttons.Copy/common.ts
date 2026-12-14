import { Pkg, pkg } from '../common.ts';

export * from '../common.ts';
export { Button } from '../Button/ui.tsx';
export { ButtonGlyph } from '../Button/ui.Glyph.tsx';

/**
 * Constants:
 */
const name = 'Buttons.Copy';
export const D = {
  name,
  displayName: Pkg.toString(pkg, name, false),
  label: 'Copy',
  size: 16,
  feedbackDelay: 1500,
} as const;
