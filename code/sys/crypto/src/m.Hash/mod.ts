/**
 * @module
 * Tools for working with cryptographic hashes.
 *
 * ---
 *
 * AUDIT NOTES
 *   Crypto libraries mirror the desgin decisions made
 *   by @v on the [@farcaster/hub-web] library.
 *
 *      circa: May 2023
 *      https://github.com/farcasterxyz/hub-monorepo/tree/main/packages/hub-web
 *
 * @example
 * ```ts
 * import { Hash } from '@sys/crypto/hash';
 *
 * const bytes = new Uint8Array([0, 97, 98, 99, 0]);
 * const digest = Hash.sha256(bytes.subarray(1, 4)); // hashes only the bytes for 'abc'
 * ```
 *
 * @example
 * Build sized parts from text or bytes.
 * ```ts
 * import { CompositeHash } from '@sys/crypto/hash';
 *
 * const snapshot = CompositeHash.builder()
 *   .add('readme.txt', 'hello')
 *   .add('image.bin', new Uint8Array([1, 2, 3]))
 *   .toObject();
 * ```
 */
export { CompositeHash, FileHashUri } from '../m.Hash.Composite/mod.ts';
export { Hash, sha1, sha256 } from './m.Hash.ts';
