/**
 * @module
 * Ring indicator for indeterminate activity.
 */
import type { t } from './common.ts';
import { RingSpinner as UI } from './ui.tsx';

/**
 * Use `RingSpinner.UI` to render the indicator.
 */
export const RingSpinner: t.RingSpinner.Lib = Object.freeze({ UI });
