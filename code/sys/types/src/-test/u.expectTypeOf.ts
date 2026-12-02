import type { t } from './common.ts';

/**
 * Check a value's type without inspecting the value at runtime.
 * The argument expression still runs.
 *
 * ```ts
 * const state = 'ready' as const;
 * expectTypeOf(state).toMatchTypeOf<string>();       // 'ready' is assignable to string.
 * expectTypeOf(state).toEqualTypeOf<'ready'>();      // Both directions must hold.
 * ```
 */
export function expectTypeOf<T>(_value: T): t.TypeEqualityMatcher<T> {
  return matcher;
}

const matcher: t.TypeEqualityMatcher<any> = {
  toEqualTypeOf: () => {},
  toMatchTypeOf: () => {},
};
