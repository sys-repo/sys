import { hashBytes } from '../m.Hash/u.hash.ts';
import { Is, type t } from './common.ts';

/**
 * Helpers:
 */
export const Wrangle = Object.freeze(
  {
    hash(bytes: Uint8Array<ArrayBuffer>, algo: t.CompositeHash.AlgoInput = 'sha256') {
      // A callback sees only its own copy of the selected range, never surrounding bytes.
      return Is.func(algo) ? algo(new Uint8Array(bytes)) : hashBytes(algo, bytes);
    },
  } as const,
);
