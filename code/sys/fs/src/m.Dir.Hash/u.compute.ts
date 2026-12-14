import { CompositeHash, Err, Fs, Path, type t } from './common.ts';

/**
 * Compute a `CompositeHash` for the given directory.
 */
export const compute: t.Dir.Hash.Compute.Method = async (dir, options = {}) => {
  dir = Fs.resolve(dir);
  const { filter, onProgress } = wrangle.computeOptions(options);
  const exists = await Fs.exists(dir);
  const fail = (message: string, cause?: t.StdError): t.Dir.Hash.Result => ({
    exists,
    dir,
    hash: CompositeHash.toComposite(),
    error: Err.std(message, { cause }),
  });
  if (!exists) return fail('Directory does not exist.');
  if (!await Fs.Is.dir(dir)) return fail('Path is not a directory.');

  const paths = (await Fs.glob(dir).find('**'))
    .filter((m) => m.isFile)
    .filter((m) => (filter ? filter(m.path) : true));
  const builder = CompositeHash.builder();
  for (const [index, entry] of paths.entries()) {
    const path = Path.relative(dir, entry.path);
    if (onProgress) await onProgress({ dir, path, current: index + 1, total: paths.length });
    const file = await Fs.read(entry.path);
    if (!file.ok || file.data === undefined) {
      return fail(`Cannot read selected file: ${path}`, file.error);
    }
    builder.add(path, file.data);
  }

  return { exists, dir, hash: builder.toObject(), error: undefined };
};

/**
 * Helpers
 */
const wrangle = {
  computeOptions(input?: t.Dir.Hash.Compute.Options | t.Fs.Path.Filter) {
    if (!input) return {};
    if (typeof input === 'function') return { filter: input };
    return input;
  },
} as const;
