import { Err, Fs, Is, Json, Path, type t } from './common.ts';

/**
 * Update a template JSON file using structured mutation.
 */
export const updateJson: t.TmplFileLib['updateJson'] = async <T extends t.Json>(
  path: t.StringPath,
  modify?: t.TmplJsonUpdate<T>,
) => {
  type Result = t.TmplJsonFileUpdateResponse<T>;

  if (!(await Fs.exists(path))) return withError(`The given file path does not exist: ${path}`);
  if (!(await Fs.Is.file(path))) return withError(`The given path is not a file: ${path}`);

  const beforeText = await Fs.readText(path);
  if (beforeText.data === undefined || beforeText.error) {
    return withError(beforeText.error ?? `Failed to read JSON file: ${path}`);
  }
  const before = beforeText.data;

  if (before.trim().length === 0) return withError('JSON file is empty.', { before });

  let original: T | undefined;
  try {
    const jsonc = Path.extname(path) === '.jsonc';
    original = Json.parse<T | undefined>(before, undefined, { jsonc });
  } catch (cause) {
    return withError(Err.std(cause), { before });
  }
  if (original === undefined) return withError(`Failed to parse JSON file: ${path}`, { before });

  const next = structuredClone(original);
  if (Is.func(modify)) await modify(next);

  const after = `${Json.stringify(next, 2)}\n`;
  const changed = before !== after;
  const data = { before: original, after: next };

  if (changed) {
    const write = await Fs.write(path, after, { force: true });
    if (write.error) return withError(write.error, { before, after, data });
  }

  return { changed, before, after, data };

  function withError(
    err: string | t.StdError,
    state: Partial<Pick<Result, 'before' | 'after' | 'data'>> = {},
  ): Result {
    const { before = '', after = '', data } = state;
    const error = Is.string(err) ? Err.std(err) : err;
    const result = { changed: false, before, after, error } as const;
    return data === undefined ? result : { ...result, data };
  }
};
