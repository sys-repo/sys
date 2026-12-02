/**
 * Compile-time assertions about the assignability of `T`.
 */
export type TypeEqualityMatcher<T> = {
  /**
   * Require `T` and `U` to be assignable to each other. This is not type identity:
   * `{ readonly x: number }` and `{ x: number }` pass this check.
   */
  toEqualTypeOf<U extends T>(
    ..._assert: [T] extends [U] ? ([U] extends [T] ? [] : ['type-mismatch']) : ['type-mismatch']
  ): void;

  /** Require `T` to be assignable to `U`; the reverse need not hold. */
  toMatchTypeOf<U>(..._assert: [T] extends [U] ? [] : ['not-assignable']): void;
};
