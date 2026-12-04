import { TextUpdate } from '@sys/text/update';
import { Err, Fs, Is, type t } from './common.ts';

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

  const visit: t.TextUpdate.Line.Visit | undefined = Is.func(modify)
    ? (line) => visitLine(path, line, modify)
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

function visitLine(path: t.StringPath, line: t.TextUpdate.Line.Context, modify: t.TmplLineUpdate) {
  const edits: t.TextUpdate.Line.EditResult[] = [];
  const record = (op: t.TmplFileChange['op'], edit: t.TextUpdate.Line.EditResult) => {
    edits.push('error' in edit ? edit : { ...edit, label: `line:${line.index}:${op}` });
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
      record('modify', line.replace(next));
    },
    insert(text, position = 'before') {
      const edit = position === 'after' ? line.insertAfter(text) : line.insertBefore(text);
      record('insert', edit);
    },
    delete() {
      record('delete', line.delete());
    },
  });
  return edits;
}

function toTmplChange(change: t.TextUpdate.Change): t.TmplFileChange {
  const [, rawIndex, labelOp] = change.label?.split(':') ?? [];
  const index = Number(rawIndex ?? 0);
  const fallback = change.op === 'replace' ? 'modify' : change.op;
  const op = labelOp === 'insert' || labelOp === 'delete' || labelOp === 'modify'
    ? labelOp
    : fallback;
  return { line: { index }, before: change.before, after: change.after, op };
}
