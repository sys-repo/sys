import { selectBytes } from '../m.Hash/u.input.ts';
import { Is, type t } from './common.ts';
import { FileHashUri } from './m.Uri.ts';
import { digest } from './u.digest.ts';
import { Wrangle } from './u.wrangle.ts';

type Parts = t.DeepMutable<t.CompositeHashParts>;

export const builder: t.CompositeHash.Lib['builder'] = (input = {}) => {
  const { algo = 'sha256', initial } = wrangle.options(input);
  // Private dictionary: every key is data, never an inherited setter (including __proto__).
  const parts: Parts = Object.create(null);
  let _digest: string | undefined;
  const reset = () => (_digest = undefined);

  const api: t.CompositeHash.Builder = {
    algo,

    get length() {
      return Object.keys(parts).length;
    },

    get digest() {
      if (api.length === 0) return '';
      return _digest ?? (_digest = digest(parts, { algo }));
    },

    get parts() {
      return { ...parts };
    },

    add(key, value) {
      const bytes = selectBytes(value);
      const size = bytes.byteLength;
      const hash = Wrangle.hash(bytes, algo);
      if (!hash || FileHashUri.fromUri(hash).hash !== hash) {
        throw new TypeError(`Invalid hash token for composite part: ${key}`);
      }
      parts[key] = FileHashUri.toUri(hash, size);
      reset();
      return api;
    },

    remove(key) {
      reset();
      delete parts[key];
      return api;
    },

    toObject() {
      return {
        digest: api.digest,
        parts: api.parts,
      };
    },

    toString: () => api.digest,
  };

  // Initialize.
  initial?.forEach(({ key, value }) => api.add(key, value));
  return api;
};

/**
 * Helpers
 */
const wrangle = {
  options(input?: t.CompositeHash.Builder.OptionsInput): t.CompositeHash.Builder.Options {
    if (!input) return {};
    if (Is.array(input)) return { initial: input };
    if (Is.string(input) || Is.func(input)) return { algo: input };
    return input;
  },
} as const;
