import type { Json as JsonValue, JsonString, StdError } from '@sys/types';

export type Json = JsonValue;

type JsonInput = JsonString | undefined;
type JsonParseOptions = { jsonc?: boolean };

export declare namespace Json {
  /**
   * Helpers for working with JavaScript Object Notation (JSON)
   * (RFC-8259).
   */
  export type Lib = {
    /** Encode plain JSON data, compact by default, with no trailing newline. Throws on non-data or cycles. */
    stringify(input: unknown, space?: string | number): string;

    /**
     * Parse a JSON string (or return the default/undefined) - throws.
     *
     * Overload 1: `parse<T>(input)` → `T | undefined`
     * Overload 2: `parse<T>(input, default)` → `T`
     */
    parse: {
      <T>(input: JsonInput): T | undefined;
      <T>(input: JsonInput, defaultValue: JsonParseDefault<T>): T;
      <T>(input: JsonInput, defaultValue: JsonParseDefault<T>, options: JsonParseOptions): T;
    };

    /**
     * Parse with error capture.
     *
     * Overload 1: `safeParse<T>(input)` → `{ ok: true; data: T | undefined } | { ok: false; error }`
     * Overload 2: `safeParse<T>(input, default)` → `{ ok: true; data: T } | { ok: false; error }`
     */
    safeParse: {
      <T>(input: JsonInput): JsonParseResult<T | undefined>;
      <T>(input: JsonInput, defaultValue: JsonParseDefault<T>): JsonParseResult<T>;
      <T>(
        input: JsonInput,
        defaultValue: JsonParseDefault<T>,
        options: JsonParseOptions,
      ): JsonParseResult<T>;
    };
  };
}

/** Default value to use when parsing. */
export type JsonParseDefault<T> = T | (() => T);
/** Response from `Json.safeParse` method. */
export type JsonParseResult<T> = { ok: boolean; data: T; error?: StdError };
