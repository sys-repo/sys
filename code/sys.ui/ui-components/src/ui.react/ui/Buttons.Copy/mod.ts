/**
 * @module
 * Copy action for the Buttons family.
 */
import type { t } from './common.ts';
import { Confirmed } from './ui.Confirmed.tsx';
import { CopyButton as UI } from './ui.tsx';
import { useAction } from './use.Action.ts';

/**
 * Copy control and its opt-in action owner.
 */
export const CopyButton: t.CopyButton.Lib = Object.freeze({
  UI,
  Confirmed,
  useAction,
});
