import { Type } from './common.ts';

// Admit a drive root (C:/ or C:\), but never a scheme prefix, including x://.
const drive = /[A-Za-z]:(?:\\|\/(?!\/))/.source;
const scheme = /[A-Za-z][A-Za-z0-9+.-]*:/.source;
// Pi trims explicit paths. Reject edge whitespace, NUL, and JS line terminators.
const literal = String.raw`(?!\s)(?!.*\s$)[^\x00\r\n\u2028\u2029]+`;
const skillPath = `^(?:(?=${drive})|(?!${scheme}))${literal}$`;

/** Profile skills schema fragment. */
export const skills = Type.Optional(Type.Array(Type.String({ pattern: skillPath })));
