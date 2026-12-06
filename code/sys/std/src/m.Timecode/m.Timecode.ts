import type { t } from './common.ts';

import { VClock, VTime } from './clock/mod.ts';
import { Composite } from './composite/mod.ts';
import { Ops } from './core.ops/mod.ts';
import { format, is, kindOf, parse, parseClock, sort, toEntries } from './core/mod.ts';
import { Experience } from './experience/mod.ts';
import { Pattern } from './m.Pattern.ts';
import { Slice } from './slice/mod.ts';

export const Timecode: t.Timecode.Lib = Object.freeze({
  Ops,
  Pattern,
  Experience,

  Slice,
  Composite,
  VTime,
  VClock,

  is,
  parse,
  parseClock,
  sort,
  format,
  kindOf,
  toEntries,
});
