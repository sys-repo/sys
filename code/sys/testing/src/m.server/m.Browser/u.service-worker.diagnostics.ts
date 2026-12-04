import { Err, Is, Str, type t } from './common.ts';

type Entry = t.Browser.ServiceWorker.Diagnostics.Entry;

type Limits = {
  readonly maxDiagnostics: number;
  readonly maxDiagnosticLength: number;
};

export function collectScenarioDiagnostics(sessionId: string, limits: Limits) {
  const entries: Entry[] = [];
  let omitted = 0;
  let omittedErrors = 0;
  let open = true;
  let cursor = { entries: 0, omitted: 0, omittedErrors: 0 };

  const capture = (entry: Entry) => {
    if (entries.length < limits.maxDiagnostics) entries.push(entry);
    else {
      omitted += 1;
      if (entry.level === 'error') omittedErrors += 1;
    }
  };
  const snapshot = () => freezeDiagnostics(entries, omitted, omittedErrors);

  return {
    onMessage(message: t.Browser.Chrome.Cdp.Message) {
      if (!open || message.sessionId !== sessionId) return;
      const entry = toDiagnostic(message, limits.maxDiagnosticLength);
      if (entry) capture(entry);
    },
    takeStep() {
      const result = freezeDiagnostics(
        entries.slice(cursor.entries),
        omitted - cursor.omitted,
        omittedErrors - cursor.omittedErrors,
      );
      cursor = { entries: entries.length, omitted, omittedErrors };
      return result;
    },
    actionError(cause: unknown) {
      if (entries.length < limits.maxDiagnostics) {
        capture(
          diagnostic('navigation', 'error', Err.std(cause).message, limits.maxDiagnosticLength),
        );
      } else {
        omitted += 1;
        omittedErrors += 1;
      }
      const error = cause instanceof Error ? cause : Err.normalize(cause);
      Object.defineProperty(error, 'diagnostics', {
        value: snapshot(),
        enumerable: true,
        configurable: false,
        writable: false,
      });
      return error;
    },
    finish() {
      open = false;
      return snapshot();
    },
  };
}

function freezeDiagnostics(entries: readonly Entry[], omitted: number, omittedErrors: number) {
  return Object.freeze({
    entries: Object.freeze([...entries]),
    truncated: omitted > 0,
    omitted,
    omittedErrors,
  });
}

function toDiagnostic(message: t.Browser.Chrome.Cdp.Message, maxLength: number): Entry | undefined {
  const params = Is.record(message.params) ? message.params : {};
  if (message.method === 'Runtime.exceptionThrown') {
    const detail = Is.record(params.exceptionDetails) ? params.exceptionDetails : {};
    const exception = Is.record(detail.exception) ? detail.exception : {};
    return diagnostic(
      'runtime',
      'error',
      firstString(exception.description, detail.text),
      maxLength,
    );
  }
  if (message.method === 'Runtime.consoleAPICalled') {
    const level = diagnosticLevel(params.type);
    if (!level) return undefined;
    const args = Is.array(params.args) ? params.args : [];
    const text = args.map((item) => {
      const arg = Is.record(item) ? item : {};
      return firstString(arg.value, arg.description);
    }).join(' ');
    return diagnostic('console', level, text, maxLength);
  }
  if (message.method === 'Log.entryAdded') {
    const entry = Is.record(params.entry) ? params.entry : {};
    const level = diagnosticLevel(entry.level);
    if (!level) return undefined;
    return diagnostic('log', level, firstString(entry.text, entry.url), maxLength);
  }
  return undefined;
}

function diagnosticLevel(level: unknown): Entry['level'] | undefined {
  if (level === 'error' || level === 'warning') return level;
  return undefined;
}

function diagnostic(
  source: Entry['source'],
  level: Entry['level'],
  text: string,
  maxLength: number,
) {
  const normalized = text || `${source} ${level}`;
  return Object.freeze({
    source,
    level,
    text: Str.truncate(normalized, maxLength),
    truncated: normalized.length > maxLength,
  });
}

function firstString(...values: readonly unknown[]) {
  for (const value of values) if (Is.str(value)) return value;
  return '';
}
