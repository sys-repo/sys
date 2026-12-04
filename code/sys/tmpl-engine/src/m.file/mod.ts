/**
 * @module
 */
import type { TmplFileLib } from './t.ts';
import { update } from './u.update.ts';
import { updateJson } from './u.updateJson.ts';

export const File: TmplFileLib = Object.freeze({
  update,
  updateJson,
});
