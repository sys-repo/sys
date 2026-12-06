import { selectBytes } from '../m.Hash/u.input.ts';
import type { t } from './common.ts';
import { FileHashUri } from './m.Uri.ts';
import { Wrangle } from './u.wrangle.ts';

export const digest: t.CompositeHash.Lib['digest'] = (parts, { algo } = {}) => {
  const hashes = Object.keys(parts).sort().map((key) => {
    const { hash } = FileHashUri.fromUri(parts[key]);
    if (!hash) throw new TypeError(`Invalid URI for composite part: ${key}`);
    return hash;
  });
  return Wrangle.hash(selectBytes(hashes.join('\n')), algo);
};
