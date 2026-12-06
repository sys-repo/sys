import { Is, Json, Str } from './common.ts';

const standardFields = ['name', 'message', 'stack', 'cause'];
const unreadable = '[unreadable]';
const truncated = '[truncated]';
const limits = { depth: 5, members: 64, field: 512, section: 2048 };

/**
 * Copies a human-readable error preview to the clipboard.
 */
export async function copyToClipboard(err: unknown) {
  await navigator.clipboard.writeText(formatErrorForClipboard(err));
}

/**
 * Formats an error for people, not for round-tripping. Details are bounded and may be incomplete.
 */
export function formatErrorForClipboard(err: unknown): string {
  const name = safeGet(err, 'name');
  const message = safeGet(err, 'message');
  const stack = safeGet(err, 'stack');
  const cause = safeGet(err, 'cause');
  const isErr = message !== undefined || stack !== undefined || isError(err);

  const title = isErr ? (Is.string(name) && name ? name : 'Error') : 'Non-Error value thrown';
  const detail = messageText(message);
  const heading = detail ? `${title}: ${detail}` : title;
  const lines = [detail ? `${clip(title)}: ${clip(detail)}` : clip(title)];

  const stackText = formatStack(stack, heading);
  if (stackText) lines.push('', stackText);

  function addSection(label: string, body: string | undefined) {
    if (body === undefined) return;
    const indented = body.trimEnd().split('\n').map((line) => (line ? `  ${line}` : line));
    lines.push('', `${label}:`, clip(indented.join('\n'), limits.section));
  }

  if (cause !== undefined) addSection('cause', formatDetails(cause));
  if (Is.object(err)) addSection('props', formatDetails(err, true));
  if (!isErr) addSection('value', formatDetails(err));
  return lines.join('\n') + '\n';
}

/**
 * Helpers:
 */
function clip(text: string, max = limits.field): string {
  return Str.truncate(text, max, { ellipsis: ` ${truncated}` });
}

function isError(value: unknown): boolean {
  try {
    return Is.error(value);
  } catch {
    return false;
  }
}

function safeGet(value: unknown, key: string): unknown {
  if (!Is.object(value)) return undefined;
  try {
    return Reflect.get(value, key);
  } catch {
    return undefined;
  }
}

function messageText(value: unknown): string {
  if (value === undefined) return '';
  if (Is.string(value)) return value;
  if (Is.number(value) || Is.bool(value) || value === null || Number.isNaN(value)) {
    return String(value);
  }
  return unreadable;
}

function formatStack(value: unknown, heading: string): string {
  try {
    if (Is.array(value)) {
      const lines = readArray(value, (index) => index < limits.members, (index) => {
        const entry = readMember(value, String(index));
        if (!Is.string(entry)) return unreadable;
        return index === 0 && entry.trim() === heading.trim() ? '' : clip(entry);
      });
      if (lines[0] === '') lines.shift();
      return clip(lines.join('\n').trimEnd(), limits.section);
    }
    if (!Is.string(value)) return '';
    const firstBreak = value.indexOf('\n');
    const first = firstBreak < 0 ? value : value.slice(0, firstBreak);
    const body = first.trim() === heading.trim()
      ? (firstBreak < 0 ? '' : value.slice(firstBreak + 1))
      : value;
    return clip(body.trimEnd(), limits.section);
  } catch {
    return unreadable;
  }
}

function formatDetails(value: unknown, props = false): string | undefined {
  let remaining = limits.members;
  let omitted = false;

  function visit(input: unknown, ancestors: object[], omitStandard = false): unknown {
    if (Is.string(input)) return clip(input);
    if (input === null || Is.bool(input)) return input;
    if (Is.number(input)) return Number.isFinite(input) ? input : `[${input}]`;
    if (!Is.object(input)) return `[${typeof input}]`;
    if (ancestors.includes(input)) return '[Circular]';
    if (ancestors.length >= limits.depth) return '[depth limit]';

    const path = [...ancestors, input];
    const child = (key: string) => {
      remaining--;
      try {
        return visit(readMember(input, key), path);
      } catch {
        return unreadable;
      }
    };
    if (!omitStandard && Is.array(input)) {
      return readArray(input, () => remaining > 0, (index) => child(String(index)));
    }

    const entries: [string, unknown][] = [];
    for (const key of Object.keys(input)) {
      if (omitStandard && standardFields.includes(key)) continue;
      if (remaining === 0) {
        omitted = true;
        break;
      }
      if (key.length > limits.field) {
        remaining--;
        omitted = true;
        continue;
      }
      entries.push([key, child(key)]);
    }
    if (omitStandard && entries.length === 0 && !omitted) return undefined;
    return Object.fromEntries(entries);
  }

  try {
    const preview = visit(value, [], props);
    if (preview === undefined) return undefined; // No extra properties.
    const text = Is.string(preview) ? preview : Json.stringify(preview, 2).trimEnd();
    return omitted ? `${text}\n${truncated}` : text;
  } catch {
    return unreadable;
  }
}

function readMember(value: object, key: string): unknown {
  const descriptor = Object.getOwnPropertyDescriptor(value, key);
  return descriptor && 'value' in descriptor ? descriptor.value : unreadable;
}

function readArray(
  value: unknown[],
  canRead: (index: number) => boolean,
  render: (index: number) => unknown,
): unknown[] {
  const length = Object.getOwnPropertyDescriptor(value, 'length')?.value;
  if (!Is.number(length) || !Number.isSafeInteger(length) || length < 0) return [unreadable];

  const entries: unknown[] = [];
  // Read by position without invoking an input iterator or scanning beyond the preview.
  for (let index = 0; index < length; index++) {
    if (!canRead(index)) {
      entries.push(truncated);
      break;
    }
    entries.push(render(index));
  }
  return entries;
}
