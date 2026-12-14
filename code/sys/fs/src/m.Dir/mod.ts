/**
 * @module
 * Helpers for working with file-system directories.
 *
 * @example
 * ```ts
 * import { Dir } from '@sys/fs';
 *
 * const result = await Dir.Hash.compute('./path/to/input-dir');
 * if (result.error) throw result.error;
 * console.log(result.hash.digest);
 * ```
 */
export { Dir } from './m.Dir.ts';
