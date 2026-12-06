import { sha1 as toSha1 } from '@noble/hashes/legacy.js';
import { sha256 as toSha256 } from '@noble/hashes/sha2.js';
import { encodeBase64 } from '@std/encoding';

import type { t } from './common.ts';
import { selectBytes } from './u.input.ts';

/**
 * Hash UTF-8 text or a selected byte range with SHA-1.
 */
export const sha1: t.Hash.Lib['sha1'] = (input, { encoding, prefix } = {}) =>
  hashBytes('sha1', selectBytes(input), encoding, prefix);

/**
 * Hash UTF-8 text or a selected byte range with SHA-256.
 */
export const sha256: t.Hash.Lib['sha256'] = (input, { encoding, prefix } = {}) =>
  hashBytes('sha256', selectBytes(input), encoding, prefix);

export const toHex: t.Hash.Lib['toHex'] = (bytes) => {
  let output = '';
  for (let i = 0; i < bytes.length; i++) {
    const hex = bytes[i].toString(16).padStart(2, '0');
    output += hex;
  }
  return output;
};

/** Hash an already admitted range and encode its raw digest bytes. */
export function hashBytes(
  algorithm: 'sha1' | 'sha256',
  bytes: Uint8Array<ArrayBuffer>,
  encoding: t.Hash.Options['encoding'] = 'hex',
  prefix = true,
): string {
  const digest = algorithm === 'sha1' ? toSha1(bytes) : toSha256(bytes);
  const text = encoding === 'base64' ? encodeBase64(digest) : toHex(digest);
  return prefix ? `${algorithm}-${text}` : text;
}
