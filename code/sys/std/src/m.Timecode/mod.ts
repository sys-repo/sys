/**
 * @module Timecode
 *
 * Pure functional utilities for working with media-style timecodes:
 * `MM:SS`, `HH:MM:SS`, or `HH:MM:SS.mmm`.
 *
 * Core:
 * - `Timecode.pattern` → regex string for validation
 * - `Timecode.regex` → compiled `RegExp`
 * - `Timecode.is()` → type guard for valid codes
 * - `Timecode.kindOf()` → lexical form ('MM:SS' | 'HH:MM:SS' | 'HH:MM:SS.mmm')
 * - `Timecode.parse()` → parse a valid fixed-width timecode to milliseconds
 * - `Timecode.parseClock()` → parse a media clock such as `1:02:03.4`, or return `undefined`
 * - `Timecode.format()` → format milliseconds into a timecode
 * - `Timecode.sort()` → stable lexical/temporal ordering
 * - `Timecode.toEntries()` → convert `{ [tc]: data }` → sorted entries
 *
 * Functional ops:
 * - `find()` → first entry matching predicate
 * - `findAtOrBefore()` → latest ≤ target seconds
 * - `neighbors()` → previous / next around a time
 * - `between()` → entries within `[start, end)`
 * - `nearest()` → N closest entries to a time
 *
 * Example:
 * ```ts
 * import { Timecode } from '@sys/std/timecode';
 *
 * if (Timecode.is('03:25.000')) {
 *   const ms = Timecode.parse('03:25.000');
 *   console.log(Timecode.format(ms + 500)); // → '03:25.500'
 * }
 * ```
 */
export { between, find, findAtOrBefore, nearest, neighbors } from './core.ops/mod.ts';
export { Timecode } from './m.Timecode.ts';
