import type { t } from './common.ts';

const PREFIX = '\x1b]8;;';
const STRING_TERMINATOR = '\x1b\\';
const CLOSE = `${PREFIX}${STRING_TERMINATOR}`;

/**
 * Inspect terminal hyperlinks in captured CLI output without stripping label styles.
 */
export const TerminalLink: t.TerminalLink.Lib = Object.freeze({
  prefix: PREFIX,
  label(input: string, url: URL) {
    const open = `${PREFIX}${url.href}${STRING_TERMINATOR}`;
    const start = input.indexOf(open);
    if (start < 0) return undefined;
    const labelStart = start + open.length;
    // A new open frame cannot lend its closer to an unterminated link.
    const boundary = input.indexOf(PREFIX, labelStart);
    if (boundary < 0 || !input.startsWith(CLOSE, boundary)) return undefined;
    return input.slice(labelStart, boundary);
  },
});
