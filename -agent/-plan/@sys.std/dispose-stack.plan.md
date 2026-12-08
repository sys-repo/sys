@sys.std
dispose-stack.plan.md
- [x] d113e0db8 feat(std): add a synchronous disposal stack
- [x] b0714eacd fix(ui-dev): use Dispose.stack for specimen attachment lifetimes

## Regression

Before the fix, standalone Safari on the affected Mac showed the Spinner.Ring controls but no ring or dark subject background. Its console reported `ReferenceError: Can't find variable: DisposableStack`. Scotty reported the same error for Bullet; Brave rendered the subject. The favicon 404 is unrelated.

Commit `fa683998e` introduced two native stack allocations in `code/sys.ui/ui-dev/src/ui.react.devharness/u/m.Spec/u.attachments.ts`. The first runs before `ctx.subject.render` and the theme effects. Controls render in a separate spec step, so a working sidebar is consistent with failed attachment. The second allocation is on retirement: fixing only the first would leave reset and teardown broken.

## 1. Own callback cleanup in `@sys/std/dispose`

Extend the existing `Dispose` type and implementation in `code/sys/std/src/m.Dispose/`. Expose `Dispose.stack()` returning a synchronous callback owner with `defer(fn)`, `dispose()`, and read-only `disposed`. It is not a full ECMAScript `DisposableStack` replacement. Use the same implementation in every runtime. Do not branch on native support, mutate globals, change the symbol-only `@sys/std/dispose/compat` entrypoint, or add async, observable, or lexical disposal APIs.

- Dispose in reverse registration order. Mark closed and detach the registrations before invoking user code; repeated or reentrant disposal does nothing, even after a failed drain. Reject `defer` after closure with `ReferenceError`; do not run that callback.
- Attempt every registered callback. Rethrow a single failure unchanged, including a non-Error or `undefined`. For multiple failures, specify `AggregateError.errors` in callback execution order, preserving the raw values. This is a callback-stack contract, not native `SuppressedError` emulation.
- Write owner-level tests for empty disposal, order, state observed inside a callback, reentry, late registration, and one versus multiple failures. Exercise success and failure without relying on native `DisposableStack` or `SuppressedError`. From `code/sys/std`, run `deno task test --trace-leaks ./src/m.Dispose/-test` and `deno task check`.

## 2. Adopt the primitive in DevHarness and prove the visible fix

Replace both allocations in `u.attachments.ts`. Use explicit disposal for the short-lived teardown stack instead of `using`. Preserve the existing order: subscription wiring, local effects, shared effects for the last member, then lifecycle completion with its reason. The harness still owns the immediate release of subscriptions returned after synchronous retirement. Rollback must preserve the initiating setup failure if cleanup also throws.

- Keep the change in the shared attachment path. No change to Bullet, Spinner.Ring, Reset, Scotty, or unrelated Deno-only uses of native stacks.
- From `code/sys.ui/ui-dev`, run `deno task test --trace-leaks ./src/ui.react.devharness/u/m.Spec/-u.attachments.test.ts` and `deno task check`. Exercise attach → retire → reattach; check cleanup and subject delivery, not just the absence of an exception.
- Verify the actual specimens on the affected Safari with `typeof globalThis.DisposableStack === 'undefined'`. Record Safari version and observed results: Spinner.Ring paints its ring on the dark background on first load; Bullet Reset selects Selected and paints the centered blue dot. Repeat Reset to exercise retirement and reattachment. Neither path may emit the missing-global error.
- A passing Deno suite, a clean Chrome navigation, a rendered sidebar, or isolated BulletList geometry does not substitute for that Safari check.

## Verification record

- **Visible result:** On the affected Mac (Safari 27.2), the operator's Safari screenshot shows the default ring centered on its dark canvas. The Scotty screenshot shows the centered blue Bullet with Selected active. These establish paint, not the sequence of interactions or console output.
- **Lifecycle:** All 61 attachment test steps passed, including renderer registration, retirement, and reattachment with the native constructor removed. The disposal suite passed (14 tests, 109 steps); package type and formatting checks passed.
- **Evidence limit:** The browser console's `typeof` result, first-load timing, and repeated Bullet Reset in standalone Safari were not independently recorded.
