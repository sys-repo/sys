import { HashIs, type t } from './common.ts';

export const toComposite: t.CompositeHash.Lib['toComposite'] = (input) => {
  if (!input) return { digest: '', parts: {} };
  return HashIs.compositeBuilder(input) ? input.toObject() : input;
};
