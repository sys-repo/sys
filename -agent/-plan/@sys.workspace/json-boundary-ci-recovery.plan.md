@sys.workspace
json-boundary-ci-recovery.plan.md
- [x] 6262fcbe9 fix(model-slug): omit absent values from derived JSON manifests
- [x] 15b535baa fix(ui): return JSON-safe passkey begin options
- [x] 050fe436f test(ui): assert passkey runtime redaction directly
- [x] d302ed9e6 test(tools): use staged manifest bytes for R2 equality fixtures
- [x] 248c4bd7f feat(std): centralize checked media clock parsing in Timecode
- [x] 41caeaeb3 test(driver-pi): exercise absent GUI package labels

## Outcome and boundary

Recover the five remaining package jobs from the reported CI run in five independently verifiable
commits. `ce9f6b3e3` tightened `Json.stringify` to accept only JSON data and changed its default
output to compact text without an implicit final LF. This exposed different contracts: producers
must build JSON data, observation tests need not serialize runtime objects, and exact-byte fixtures
must use the bytes their producer actually emitted.

Keep strict serialization, existing authorities, permissions, and negative proofs. No native JSON
fallback, generic sanitizer, dependency upgrade, or unrelated cleanup. This plan is not authority to
land, push, deploy, or change CI. The opening arc is the sole landing ledger.

## Reproduction baseline

Local checkout `c6b76074c`, Deno 2.9.8 on macOS arm64. The failing CI SHA and job logs were not
supplied. The Linux workflow uses Deno 2.9.8 on Ubuntu 24.04. Compare failing leaves and first
failure sites, not raw totals: the test runner can count a failed leaf and its containing step.

| Package | Local evidence |
| --- | --- |
| `@sys/driver-crdt` | Already fixed by `5dca49ec2`; full task passed 10 tests / 78 steps. |
| `@sys/http` | Already fixed by `c6b76074c`; full task passed 74 tests / 578 steps and the denied-authority process proof. |
| `@tdb/data` | Two failing leaves: dataset staging and its non-interactive CLI caller. |
| `@tdb/edu-slug` | Six failing leaves: four at asset serialization, two at playback serialization. |
| `@sys/ui` | Three failing leaves: one runtime redaction assertion and two real-service sign-in paths. |
| `@sys/tools` | Two R2 exact-match leaves, inline and content-ref: one manifest write instead of zero. |
| `@sys/driver-pi` | One failing unit leaf; the full task stops in `test:unit` before later proofs. |

CRDT and HTTP are verification-only for this arc. Neither fix was reachable from the local
`origin/phil-work` ref (`7c0958260`) at intake. A local pass is not a hosted CI receipt.

## 1. Derived Slug manifests: one producer, two consumers

Both downstream writers serialize output from `SlugBundle.Transform.derive`. The asset builder
constructs `stats: { bytes, duration }` even when some values are absent. The playback path carries
optional `slice`, `pause`, and nested payload values. The exact first rejected path in each fixture is
not yet proven.

- Reproduce at the owner with real `derive` results and strict `Json.stringify`; identify the keys
  that survive schema validation with `undefined`. Cover assets and playback independently.
- Construct JSON-shaped manifests at the shared `@sys/model-slug` boundary. Omit only absent
  optional keys; preserve provided values, including zero where allowed, and keep invalid present
  values subject to validation. Do not add cleanup to both downstream writers.
- Prove successful output for each manifest branch and keep the edu-slug negative case that reports
  an invalid-duration validator issue without emitting an assets manifest. The valid playback
  sibling must still write. Check emitted bytes and make any intentional formatting or digest
  change explicit; do not conflate JSON validity with byte stability.
- Start with `deno task test --trace-leaks ./src/m.bundle/m.Transform` from `code/sys.model/model-slug`.
  Then run `deno task test` in that module and in `deploy/@tdb.data` and `deploy/@tdb.edu.slug`.

## 2. Passkey begin replies: make the service own the wire data

In pinned SimpleWebAuthn, authentication options have own `allowCredentials` and `extensions`
properties set to `undefined` when omitted. Account Service forwards the returned options into its
accepted begin reply. The observed integration failures are a remote error during fresh sign-in
and a sign-in that fails before the expected native extension admission assertion.

- Prove the failing shape on the actual service reply before changing code. Construct the supported
  JSON options at the Account Service owner, before result admission. Preserve generated values,
  omission semantics, challenge correlation, credential selection, and transaction cleanup.
- Keep HttpCmd strict and errors redacted. The bounded-transport tests must still prove uncertain
  dispatch without automatic retry, successful explicit fresh sign-in, and rejection of unsupported
  native extension output without silently discarding it.
- From `code/sys.ui/ui`, run `deno task test --trace-leaks ./-sample/passkey` and separate any remaining
  runtime-redaction failure from the wire evidence. Run the full UI task after both UI cuts.

## 3. Passkey runtime redaction: assert the actual observations

The runtime test serializes `{ states, events, runtime }`, although its event notifications are
intentionally `undefined` and the live runtime is a capability, not JSON data. Replace the string
scan with direct checks on the actual public surfaces and observed states. Assert the admitted
shape and secret exclusion without projecting away the surface under test. Preserve event counts,
immutability, and the no-getter-side-effect proof. No runtime or wire behavior changes.

Verify with `deno task test --trace-leaks ./-sample/passkey/m.Account.Runtime/-test` and then
`deno task test` from `code/sys.ui/ui`.

## 4. R2 exact-byte fixtures: use Dist output

The two positive fixtures synthesize remote text with `Json.stringify(dist)`. Dist emits its own
two-space JSON plus one final LF, so a fresh serialization does not stand in for staged bytes.
Feed both remote fixture lanes the actual staged `dist.json` bytes. Preserve zero writes on an exact
match, the no-asset-read proof, and the same-data/different-byte negative cases (formatting and BOM).
Do not change R2 comparison, Dist formatting, or publish order.

From `code/sys.tools`, run `deno task test:deploy --filter 'R2 Provider: push'`, then `deno task test`.

## 5. Pi package-label fixture: test physical absence

The covered package policy fixture spreads an own `pkg: undefined` into the absent-label case and
fails before either authority check. Build the absent case with no root `pkg` key, even if the base
fixture has one. Preserve original-label and changed-label cases, the content pin, and both package
checks. Do not change package admission, profile policy, or permissions.

From `code/sys.driver/driver-pi`, run `deno task test:profiles:unit`, then the full `deno task test`
router, including its later process, evidence-authority, and preview leaves.

The planned `test(driver-pi): omit the root package label in the absent-label fixture` landed as
`41caeaeb3 test(driver-pi): exercise absent GUI package labels`. Local verification on the checkout
through `0b4d25f0f` (only a buffer-note commit added by `1df52a514`): profiles unit passed 29 tests /
244 steps, including both package checks in the changed- and absent-label case. The full router
passed: unit 79 / 579, reset process 1 / 1, profiles process 2 / 17, profiles permissions 1 / 2,
evidence authority 1 / 5, and real preview 1 / 5. This is not a hosted CI receipt.

## 6. Independent follow-up: checked media clocks

This is a separate API change, not a prerequisite for any recovery fix. Promote the private clock
parser in `@sys/std`'s `Timecode.Composite` timeline builder to `Timecode.parseClock(input: string):
t.Msecs | undefined`. Preserve the existing contracts of `Timecode.is` and `Timecode.parse`.

- Before implementation, inventory media-clock parsing across the **entire `sys` repository**,
  not just the three known implementations or TypeScript production files. Include packages,
  deploy code, tools, scripts, samples, tests, fixtures, and documentation. Search by behavior as
  well as name: clock literals and regexes, colon splitting, fractional padding/scaling,
  hours/minutes/seconds arithmetic, and uses of strict `Timecode.is` / `Timecode.parse`. Trace
  aliases, wrappers, and callers. Record exact paths/symbols and what each accepts, returns, and
  does on invalid input. Classify each as equivalent (migrate), intentionally different (explain),
  or a test/example of either contract. Record search scope and exclusions; identify generated or
  vendored matches and their source owners rather than editing copies. Repeat the search after
  migration and account for every remaining candidate before closing this step. See the
  [clock inventory and generated-artifact evidence](./json-boundary-ci-recovery.plan/timecode-inventory.md).
- At the owner, prove `1:02:03.4` → `3_723_400`, `00:00` → `0`, and `00:60` → `undefined`.
  Cover surrounding whitespace and one-, two-, and three-digit fractions without widening the
  fixed-width grammar of `Timecode.is`.
- Migrate every equivalent parser found. The three known starting points are the composite timeline
  builder, `@sys/model-slug`'s media-sequence normalizer, and `@tdb/edu-slug`'s sequence compiler.
  Use the core function directly
  inside std and the `@sys/std/timecode` surface in consumers. Keep invalid-slice and invalid-beat
  decisions at their callers, preserve authored beat order, and leave pause-duration parsing alone.
- Run focused owner and consumer specs before their full package tests. Keep this change out of
  the manifest-omission commit.

## Closeout evidence

All six items in the opening arc landed. The [Ubuntu 24.04 / Deno 2.9.8 run](https://github.com/sys-repo/sys/actions/runs/47439170488)
on `f80363f0cde44b15af55f674eb2d8add308c3974` passed the graph check and all 57 matrix jobs,
including all seven original recovery targets: `@sys/driver-crdt`, `@sys/http`, `@tdb/data`,
`@tdb/edu-slug`, `@sys/ui`, `@sys/tools`, and `@sys/driver-pi`. The original failed SHA and logs
were not available, so this establishes a passing recovery candidate, not exact equivalence with
the original failures.

The [preceding Linux run](https://github.com/sys-repo/sys/actions/runs/47437056504) also passed all
seven recovery jobs but hit a watcher timer leak in the Vite HTML-integrity proof. The test-only
hardening landed separately in `f89c9f7d7`; it is not part of this recovery. The separate ZIP host
extraction observation is retained in the clock inventory, not counted as passing evidence.
