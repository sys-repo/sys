import { Pkg, pkg } from '../common.ts';
export * from '../common.ts';

export { Button } from '../Button/ui.tsx';
export { ButtonGlyph } from '../Button/ui.Glyph.tsx';

/**
 * Constants:
 */
const name = 'Buttons.Icons';
export const DEFAULTS = { name, displayName: Pkg.toString(pkg, name, false), size: 20 } as const;
export const D = DEFAULTS;
