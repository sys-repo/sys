/**
 * @module
 * UI load spinners.
 */
import { BarSpinner } from '../Spinners.Bar/mod.ts';
import { CircularSpinner } from '../Spinners.Circular/mod.ts';
import { RingSpinner } from '../Spinners.Ring/mod.ts';
import type { t } from './common.ts';

/**
 * UI spinner renderer set.
 */
export const Spinners: t.Spinners.Lib = {
  Bar: BarSpinner.UI,
  Circular: CircularSpinner.UI,
  Ring: RingSpinner.UI,
};
