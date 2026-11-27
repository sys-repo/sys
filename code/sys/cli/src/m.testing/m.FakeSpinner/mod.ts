import type * as t from './t.ts';
import { spinnerAdapter } from './u.adapter.ts';
import { createSpinner } from './u.create.ts';

/** Fake CLI spinner for tests that inject spinner handles. */
export const FakeSpinner: t.FakeSpinner.Lib = Object.freeze({
  create: createSpinner,
  adapter: spinnerAdapter,
});
