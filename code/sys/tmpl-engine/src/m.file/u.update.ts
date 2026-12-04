import { TextUpdate } from '@sys/text/update';
import type * as text from '@sys/text/t';
import { Err, Fs, Is, Json, Path, type t } from './common.ts';

/**
 * Update a file's content after it has been
 * laid down on the file-system within a template.
 */
export const update = (<P extends t.StringPath | t.StringPath[]>(
  path: P,
  modify?: t.TmplLineUpdate,
) =>
  Is.array<t.StringPath>(path)
    ? Promise.all(path.map((p) => updatePath(p, modify)))
    : updatePath(path, modify)) as t.TmplFileLib['update'];

export const updateJson: t.TmplFileLib['updateJson'] = async <T extends t.Json>(
  path: t.StringPath,
  modify?: t.TmplJsonUpdate<T>,
) => {
  const withError = (
    err: string | t.StdError,
    args: Partial<t.TmplJsonFileUpdateResponse<T>> = {},
  ) =>
    ({
      changed: false,
      before: args.before ?? '',
      after: args.after ?? '',
      data: args.data ?? { before: {} as T, after: {} as T },
      error: Is.string(err) ? Err.std(err) : err,
    }) satisfies t.TmplJsonFileUpdateResponse<T>;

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
    original = Json.parse<T | undefined>(before, undefined, {
      jsonc: Path.extname(path) === '.jsonc',
    });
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
};

/**
 * Helpers:
 */
async function updatePath(
  path: t.StringPath,
  modify?: t.TmplLineUpdate,
): Promise<t.TmplFileUpdateResponse> {
  const withError = (err: string | t.StdError, args: Partial<t.TmplFileUpdateResponse> = {}) =>
    ({
      changed: false,
      changes: args.changes ?? [],
      before: args.before ?? '',
      after: args.after ?? '',
      error: Is.string(err) ? Err.std(err) : err,
    }) satisfies t.TmplFileUpdateResponse;

  /**
   * Pre-flight guard checks:
   */
  if (!(await Fs.exists(path))) return withError(`The given file path does not exist: ${path}`);
  if (!(await Fs.Is.file(path))) return withError(`The given path is not a file: ${path}`);

  const f = await Fs.readText(path);
  if (f.error) return withError(f.error);

  const visit: text.TextUpdate.Line.Visit | undefined = Is.func(modify)
    ? (line) => {
      const edits: text.TextUpdate.Line.EditResult[] = [];
      const withLabel = (edit: text.TextUpdate.Line.EditResult, op: t.TmplFileChange['op']) => {
        if ('error' in edit) return edit;
        return { ...edit, label: `line:${line.index}:${op}` };
      };

      modify({
        get file() {
          return {
            path,
            get lines() {
              return line.lines;
            },
          };
        },
        get text() {
          return line.text;
        },
        get index() {
          return line.index;
        },
        get is() {
          return line.is;
        },
        modify(next) {
          edits.push(withLabel(line.replace(next), 'modify'));
        },
        insert(text, position = 'before') {
          const edit = position === 'after' ? line.insertAfter(text) : line.insertBefore(text);
          edits.push(withLabel(edit, 'insert'));
        },
        delete() {
          edits.push(withLabel(line.delete(), 'delete'));
        },
      });
      return edits;
    }
    : undefined;

  const res = TextUpdate.lines(f.data ?? '', visit, { eof: 'ensure', newline: '\n' });

  if (!res.ok) return withError(res.error.message, { before: res.before, after: res.after });
  const changes = res.changes.filter((change) => change.label !== 'normalize').map(toTmplChange);
  if (res.changed) {
    const write = await Fs.write(path, res.after, { force: true });
    if (write.error) {
      return withError(write.error, { before: res.before, after: res.after, changes });
    }
  }
  return { ...res, changes };
}

function toTmplChange(change: text.TextUpdate.Change): t.TmplFileChange {
  const [, rawIndex, rawOp] = change.label?.split(':') ?? [];
  const index = Number(rawIndex ?? 0) as t.Index;
  const op = rawOp === 'insert' || rawOp === 'delete' || rawOp === 'modify'
    ? rawOp
    : change.op === 'replace'
    ? 'modify'
    : change.op;

  return {
    line: { index },
    before: change.before,
    after: change.after,
    op,
  };
}
