# UI template maintenance: evidence and recovery

Supporting record for [the governing plan](../ui-template-maintenance.plan.md). Counts below are
historical observations, not fresh verification or broader acceptance. The plan's opening arc is the
sole landing ledger. Future blind reviewers must not receive this adjudication narrative.

## Owner and lifecycle proof

Historical focused/owner results are tests or suites / steps, not combined totals:

| Boundary             | Source receipt                                                      | Focused                            | Owner                                |
| -------------------- | ------------------------------------------------------------------- | ---------------------------------- | ------------------------------------ |
| Signal closure       | `1d532c559`; `code/sys/std/src/m.Signal/-test/-u.listeners.test.ts` | 6 / 95                             | 210 / 2,847; one ignored             |
| Pre-reset retirement | `19dc218dd`; `m.Bus/-Bus.specimen-retirement.test.ts`               | 1 / 14                             | 20 / 178                             |
| Admission            | `e608035ff`; `m.Bus/-Bus.specimen-admission.test.ts`                | 1 / 26; combined retirement 2 / 40 | 21 / 204                             |
| Attachments          | `fa683998e`; `m.Spec/-u.attachments.test.ts`                        | 1 / 59                             | 22 / 263                             |
| Template lifecycle   | `519b15ea8`; `code/-tmpl/src/-tests/-m.mod.ui.lifecycle.test.tsx`   | 1 / 34                             | No later whole-owner receipt claimed |

The `m.Bus`/`m.Spec` paths are under `code/sys.ui/ui-dev/src/ui.react.devharness/u/`.

- Signal tests reproduced eight failing leaves plus exceptional-teardown cases distinguishing
  bounded second disposal from single-pass cleanup. Retirement/admission tests cover reset
  publication, overlapping replacements, response delivery, disposal, and the reset-to-load
  continuation gap.
- Attachment tests cover denied admission, per-setter retirement, shared generations, independent
  factories/contexts, reentrant setup/teardown, renderer/type fidelity, and first raw failure
  preservation, including `undefined`. Earlier combined **4 / 110** predates the final regression;
  no later combined 111-step result was established. Exact five-file fmt/lint and diff checks
  passed.
- Template lifecycle tests use real controllers and two hosts, independent factories, render
  propagation, theme-only synchronization, reconnect, reset, retained signal identity, and storage
  failures. Fresh workers prove serialized hydration separately from cached main-thread state.
  Forcing storage reads to `null` failed both hydration cases; restoration passed.
- Related fixtures: `code/-tmpl/src/-tests/u.fixture.ui-lifecycle.tsx` and
  `code/-tmpl/src/-tests/u.worker.ui-storage.ts`. Projection attempts are counted before immutable
  deduplication; there is no production cache-reset seam. Exact four-file fmt/lint passed.
- Pre-owner candidate results **2 / 30** and **27 / 126** do not prove final attachment adoption.
  Initial adoption **1 / 30** preceded the strengthened **1 / 34**. Both authored specimen
  entrypoints type-checked; two inherited `require-await` findings were retained to preserve the
  `createDebugSignals` promise API.

Historical lifecycle command, from `code/-tmpl`:

```sh
deno task test --trace-leaks src/-tests/-m.mod.ui.lifecycle.test.tsx
```

### Retained substrate limits

- Disposal bridges can precede normalized retirement; the external-bridge test characterizes
  admission `[true, false]`, not zero upstream acquisition. Bounded second disposal is not general
  exception safety. Signal failed-activation cleanup remains separately owned; later reactive
  failures do not implicitly retire attachments.
- Reset is not veto/rollback. FIFO covers resets through response emission, not whole async runs;
  transport throws and the cold-context post-await gap retain their existing limits. Admission is a
  fresh read, not a reservation; standalone contexts are closed and holds cannot reopen disposal.
- Same-owner unsettled acquisition throws
  `Cannot attach while this owner is acquiring its shared effect`; no queue/retry is promised.
  Subject registration does not execute/await renderers and preserves explicit-undefined setter
  semantics. Cleanup must be synchronous despite void typing.
- Storage caches may lead bytes after failure; unchanged reconnect need not retry, and fresh
  factories may reuse the key-indexed registry. These tests do not establish durability.
- `code/-tmpl/-templates/tmpl.m.mod.ui.controller/u.controller.ts` subscribes in `React.useMemo` and
  disposes later. Discarded-render/replay safety is separate; its `strict: false` tests do not
  establish leak-free activation or Strict Mode replay.

## Artifact provenance

- Original baseline: `97118f747383a7e4c4b786e9cb3b2dd00e196ce5`; recovery record:
  `c62909401:-agent/-plan/@sys.ui-components/inline-label.plan.md`; removal `8a7f937c5`. Both UI
  template directories matched that baseline at `657304109`; no restoration occurred. Early parity
  **1 / 2** and experiment counts **27 / 100**, **3 / 5**, **122 / 857** were not lifecycle or paint
  acceptance. Text.Label's `818703253` scaffold was superseded by its later behavior; its unused
  stylesheet must not be restored.
- `519b15ea8` retained the old bundle blob `ecab61352086ac2a38e1a72a8804497bf8f7006a`. Adoption-time
  parity failed the two UI specimen cases, not the package type case. `84dc7dd7b` subsequently
  refreshed six specimen/debug/type entries and `repo/-deps.yaml`/`repo/-package.json`. Later raw
  materialization parity passed; do not confuse this with named generated `-SPEC.tsx` typing or
  published compatibility. `-m.mod.ui.dev.test.ts` checks localized debug factories only.
- The scoped-style delta from `41db307d7` to `917bd0922` changes exactly three of 104 bundle
  entries: `m.mod.ui/ui.tsx`, `m.mod.ui/use.Styles.ts`, and `pkg/src/ui/common/libs.ts`. No
  lifecycle or dependency projection entry belongs to this delta. The package UI barrel was
  explicitly added to parity coverage; an earlier claim that it appeared without an agent edit was
  incorrect.
- Scoped `prep:bundle` refreshes repaired comment/declaration-order drift. The final accumulator
  refinement refresh changed only `m.mod.ui/use.Styles.ts` against its pre-run backup.
  Generator-owned newline layout is not formatter-owned. The bundle test itself writes the real
  artifact.

## Scoped-style implementation proof

The production repair supplies explicit identity and resolved theme, registers invariant descendant
rules, returns private root values, and composes caller style last. Public props are unchanged. The
ten proof files remain intentionally separate; paths below are relative to `code/-tmpl/src/`:

| File                                       | Distinct boundary                                                                                                                                         |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `-test/-m.mod.ui.styles.test.tsx`          | Actual authored root, emitted bindings, connected CSSOM, live themes/identity, alpha-setting semantics, child-layout initial registration                 |
| `-test/-m.mod.ui.styles.generated.test.ts` | Named Button/XMLPanel setup, acronym identity, two independent rule blocks, block/helper deletion, generated runtime/check/build and full browser receipt |
| `-test/-m.mod.ui.styles.report.test.ts`    | Lossless repeated values, independent snapshots, PASS/FAIL/partial ERROR, optional version metadata                                                       |
| `-test/-m.mod.ui.styles.runner.test.tsx`   | Button initiation, busy locking, malformed baselines, retry, one rejected receipt per run; DOM control flow, not paint                                    |
| `-test/styles.browser/common.ts`           | Browser-safe imports, constrained public component contract, independent generated-name expectation                                                       |
| `-test/styles.browser/u.baseline.tsx`      | Historical literal recipe in isolated single-palette documents                                                                                            |
| `-test/styles.browser/u.fixture.tsx`       | Portal into the real generated root without public test-only children; paint-only, not initial timing                                                     |
| `-test/styles.browser/u.report.ts`         | Value-owned capture for visible JSON and completion receipt                                                                                               |
| `-test/styles.browser/ui.tsx`              | Computed matrix, ancestry/override placement, update/remount identities, phase/generation waits, attached rule counts                                     |
| `-tests/-m.mod.ui.parity.test.ts`          | Raw authored/embedded byte parity, separate from named setup                                                                                              |

The DOM mock drops var-border shorthands; serialized input is not computed border proof. The
baseline shares Color/CSS substrate but not candidate private bindings: this is template proof, not
a library audit. `Schedule.frames(2)` is synchronization, not a paint guarantee. Strict Mode
wrapping does not prove insertion-effect replay.

### Final bounded verification

From `code/-tmpl`:

```sh
deno task test --trace-leaks src/-test/-m.mod.ui.styles.report.test.ts src/-test/-m.mod.ui.styles.runner.test.tsx src/-test/-m.mod.ui.styles.test.tsx src/-test/-m.mod.ui.styles.generated.test.ts src/-tests/-m.mod.ui.parity.test.ts -- --browser
deno task check
```

- The implementing closure and post-accumulator-refinement runs each passed **5 suites / 14 steps**,
  including four inner generated runtime cases, generated package check/build, and Chrome **56
  complete comparisons**. UA: `HeadlessChrome/157.0.0.0`. These are separate runs, not additive
  counts. Owner check, closure exact-fourteen-file fmt/lint, subsequent exact-helper fmt/lint, and
  diff checks passed. No whole-template/workspace suite was run.
- The supplied final independent review reported the same **5 / 14**, generated checks/build, Chrome
  56-record result, owner check, and scoped diff checks, with no edits or Git mutations.
  Adjudication rechecked live source, relevant diffs, and reachable history but did not rerun tests.
- Earlier **8 / 54**, later **3 / 9**, and authored **1 / 5** receipts predate the final
  report/runner closure; do not substitute them for the final candidate's proof.
- Browser success requires ten exact phase counts, 56 unique phase/sample identities, all 26 named
  non-empty actual/baseline properties, equal values, empty differences/failures, and a completed
  receipt. Navigation, PASS headers, or array length alone are insufficient.
- Ordinary owner tests remain network-free; browser execution is opt-in. The normal generated entry
  mounts `XMLPanel.UI` through `?styles`; standard build and loopback verified-Dist serving are
  used. `Testing.Http.server` owns only the completion receipt; listeners and browser are disposed.
  A 15-second post-load window is a receipt opportunity, not proof by elapsed time.
- Localized workspace authority is `TmplTesting.LocalRepoAuthorities`. Generated-only
  `resolve.dedupe: ['react', 'react-dom']` resolved duplicate React dispatchers. This does not prove
  untouched generated-config or published-consumer compatibility. Verified-Dist transport is not a
  separate invocation of the generated `serve` CLI.

### Sensitivity and failure recovery

All executed controls below were restored; none is a retained production mutation.

| Executed control                                          | Observed discrimination                                                        |
| --------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Old mixed-case private keys                               | Production-root test found a foreground reference without a root definition    |
| Reordered declarations                                    | Authored test still passed; assertions are order-independent                   |
| Candidate weight 500                                      | Four authored palette cases failed the 600-weight assertion                    |
| Generated XMLPanel → XmlPanel                             | Literal acronym identity assertion failed                                      |
| Flattened browser nesting                                 | Incorrect-parent-root error                                                    |
| Removed intermediate override from candidate and baseline | Incorrect-override-placement error despite shared damage                       |
| Removed automatic run/receipt                             | Navigation succeeded; missing completed proof failed                           |
| Browser-only weight 500                                   | Trusted pointer run produced 56 failures; removal restored 56 PASS comparisons |
| Shared Dark code color                                    | 24 Light color failures; direct overrides and Dark samples unaffected          |
| Shared report snapshots                                   | All three report regressions failed; independent value capture restored green  |
| Restored mandatory version gate                           | Both UI-control cases failed the initially enabled-button assertion            |

The trusted CDP pointer diagnostic used the existing port-1237 build, verified hit testing and
`isTrusted`, and passed **1 test / 0 failures / 1 filtered**, with leak tracing. It was not direct
`run()` invocation. Its temporary test import was removed; `.tmp/scoped-style-manual-click.test.ts`
is recovery evidence, not a permanent test. The only allowed browser resource error was favicon 404.

That diagnostic exposed `Json.stringify` replacing repeated noncyclic aliases with `[Circular]` (48
baseline and 56 comparison markers in a failure report). Comparison execution was real, but
serialization lost evidence. `u.report.ts` now clones each actual/baseline/difference value and each
failure separately; cloning the whole graph would preserve aliases. Three regressions prove lossless
round trips, mutation isolation, and outcome/version semantics. No `@sys/std` change was made.

The runner serializes once for visible output and POST, preserves partial ERROR evidence, and shows
receipt rejection without recursive retry. Two DOM tests cover empty-version clicks, busy recovery,
malformed baselines, repeat runs, and 503 delivery. They do not prove iframe paint or pointer trust.
Additional negative controls proposed by the final reviewer were not executed.

Do not revive rejected infrastructure: ui-dev `/@fs/` failed with `Deno is not defined`; direct
owner imports reached server dependencies. Standalone HTML/server files, the third-theme fixture
API, and `dev:styles`/broad permission presets were removed. `code/-tmpl/deno.json` was restored to
tracked bytes. The generated entry with browser-only fixture imports is the supported proof route.

## Human browser acceptance

The human accepted the available evidence and closed routine manual collection. This is bounded
acceptance, not cross-browser pixel equality or proof of missing artifacts.

| Browser | Recorded evidence                                                                                                                                                              |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Firefox | Exact **160.0 (aarch64)**; repaired report `2026-11-17T07:26:58.654Z`, UA `Firefox/160.0`; 56 complete comparisons / ten phases, no differences/failures/circular placeholders |
| Safari  | Exact **27.2 (22625.2.8.11.9)**; corrected report `2026-11-17T07:33:43.788Z`, UA `Version/27.2 Safari/605.1.15`; 56 complete comparisons / ten phases, no differences/failures |
| Chrome  | Exact **157.0.8103.79**; original nested Dark/Light screenshot with reduced UA `Chrome/157.0.0.0`; automated complete reports separately recorded above                        |
| Brave   | Supplementary nested Dark/Light visual receipt, not a replacement for a required browser                                                                                       |

Original screenshots showed completed PASS headers and empty failure arrays, not complete JSON.
Later Firefox/Safari sibling-order and nested Light/Dark views matched isolated references without
obvious leakage; direct overrides stayed pink and root/intermediate overrides preserved code
styling. The human confirmed unchanged remount appearance. Both repaired reports left optional
version input `null`; About receipts supplied exact versions. An earlier screenshot set labeled
Safari was actually Firefox and was superseded by correctly associated Safari captures. Do not reuse
Firefox `145.0.2`.

Additional repaired Chrome manual JSON/views were not supplied. The human's decision closes further
collection, not that evidence gap. The reviewer did not independently execute Firefox/Safari or
inspect visual paint.

**Archival limit:** observations and report provenance were inspected in the conversation. Full JSON
payloads and later replacement images are not archived here. At the human's cleanup request, the
four original repository PNGs were removed after exact recovery copies were retained under
`.tmp/scoped-style-notes-cleanup.manual-{brave,chrome,firefox,safari}-nested-dark-light.png`. This
plan commit intentionally contains written receipts, not replayable image evidence; local recovery
copies are outside the commit unit and are not durable Git evidence.

## Scoped-style acceptance and adjudication

The supplied final fresh-session review examined production, browser/report integration, and all ten
proof files. Adjudication accepted GO: no production blocker, required consolidation, or blocking
residue. Retain independent proof boundaries rather than merge oracles for line-count reduction.
Retain the fresh local accumulator for block composition/removal; `satisfies` is a compatibility
check, not proof of dynamic key spelling or binding correspondence. No further blind pass is
required without a new concrete risk. This does not close consumer migrations or lifecycle artifact
evidence.

**Accepted, non-blocking, deferred:** `code/-tmpl/src/-test/styles.browser/ui.tsx` awaits receipt
fetch without timeout or active-run unmount cancellation. A receiver that never responds can leave
controls busy after comparisons finish; cleanup cancels scheduled startup only. The automated
receiver responds immediately, and completed comparisons remain valid. Production styling is
unaffected. Optional correction belongs in this fixture and
`code/-tmpl/src/-test/-m.mod.ui.styles.runner.test.tsx`: abort-aware stalled-fetch tests should
prove one attempt, visible timeout error, recovered controls, and unmount cancellation. No new
runner abstraction is warranted. GO does not mean defect-free or universal compatibility.

## Consumer scoped-style verification

Scope: ActionProbe and Prose.Manuscript only, against source baseline `424278663`. The production
migration preserves component identities and the distinct code line-heights (1.9 and 1), retains
ETBook loading and separate Manuscript declaration modules, and composes root bindings caller-last.
No template source, embedded bundle, dependency projection, specimen lifetime, or persistence policy
was changed. Template generation in the browser orchestrator is temporary fixture setup, not a new
template implementation, regeneration of the embedded bundle, or release.

After restoring both executed source controls, the focused command below passed **6 suites / 45
steps**. This includes seven new scoped-style steps plus unchanged activation, signal, renderer, and
API coverage. Before retiring the one-off browser harness, `deno task check --quiet` from
`code/sys.ui/ui-components` passed with that fixture included. Exact-file lint and format checks
passed for the 14 then-extant source/test files; `git diff --check` passed. These are workspace
typing/DOM receipts, separate from the computed-paint receipt below.

```sh
cd code/sys.ui/ui-components
deno task check --quiet
deno task test --trace-leaks src/-test/-scoped-styles.test.tsx src/ui.react/ui/ActionProbe/-test/-ui.keyboard.test.tsx src/ui.react/ui/ActionProbe/-test/-m.Signals.test.ts src/ui.react/ui/ActionProbe/-test/-m.Renderer.test.ts src/ui.react/ui/ActionProbe/-test/-.test.ts src/ui.react/ui/Prose.Manuscript/-test/-.test.ts
```

Executed sensitivity controls failed the intended assertions, with five other scoped-style steps
still passing: omitting ActionProbe's root composition lost its foreground binding; omitting
Manuscript heading registration failed the initial child-layout observation. Both source changes
were restored before the green run. Recovery copies are
`.tmp/consumer-scoped-styles.before-root-control.tsx` and
`.tmp/consumer-scoped-styles.before-heading-control.ts`; exact-file pre-format copies use
`.tmp/consumer-scoped-styles.prefmt.*`.

### One-off browser acceptance: human-run PASS

The human supplied a completed terminal receipt from `deno task test:scoped-styles`, run in
`code/sys.ui/ui-components` after adding the explicitly reviewed subprocess preset. Ordinary test
permissions remained unchanged; the temporary generated build used `-P=dev`, not `-A`. This
successful run supersedes the earlier `NotCapable: Requires run access to "deno"` blocker. The
agent's separate attempt was aborted and is not a passing receipt.

- Generated package `check` and `build`: **passed**.
- Browser test: **1 passed / 0 failed, 16s**; **140 complete paint comparisons**, loaded ET Book,
  and restored line-height/color sensitivity controls.
- Outer integration test: **1 passed / 0 failed, 2m24s**, including generated workspace setup/build.
- Browser UA reported `HeadlessChrome/157.0.0.0` on macOS. This is a reduced UA, not an exact Chrome
  build-version receipt.

The receiver checked every expected phase/sample/target identity and all 28 computed properties:
actual consumer roots/code/headings, both themes and mount orders, transitions, remounts, nested
same-owner roots, and caller precedence. Baselines independently transcribed isolated recipes from
`424278663`; unchanged inner content/layout and Color/CSS substrate were shared. This is bounded
consumer computed-paint evidence, not a whole-component/substrate audit, a new manual browser
matrix, or published-consumer compatibility. Provenance is the human-supplied terminal transcript
plus the inspected receiver contract; full report JSON was not archived.

### Retained regression boundary

At the human's explicit request, the multi-minute integration harness was retired after this proof,
not retained as permanent CI or a further completion gate. Removed:

- `code/sys.ui/ui-components/src/-test/-scoped-styles.build.ts`;
- `code/sys.ui/ui-components/src/-test/scoped-styles/{-browser.ts,u.baseline.ts,ui.tsx}`;
- the dedicated `test:scoped-styles` task and `scoped-styles` permission preset.

The fast `src/-test/-scoped-styles.test.tsx` and existing consumer regressions remain. Production
source was not changed by this retirement. Exact recovery copies of the four proof files and the
pre-retirement module config use `.tmp/consumer-scoped-styles.retired.*`. These local copies are
outside test discovery and the commit unit, not durable or directly executable browser fixtures. No
further slow run was performed for cleanup.

After retirement, the owner check passed again; the retained focused command passed **6 suites / 45
steps / 0 failures in 2s**. The new scoped-style suite itself took **52ms**.

### Consumer review adjudication and final test hardening

The supplied blind review returned GO with no production blockers. Adjudication retained the
production design unchanged and accepted two optional findings: strengthen declaration/reference
coverage in the retained test, and exclude behavior-neutral `deno.json` churn from the source
commit. That was the review recommendation, not the eventual commit manifest: `55d4cea12` landed 12
paths, including `code/sys.ui/ui-components/deno.json`. The reconciliation preserves that actual
history; plan artifacts remain a separate commit concern.

`expectPalette` now checks `color` → foreground, `background-color` → background, and the complete
border declaration → border variable, in addition to distinct references and root-bound values.
Declaration-boundary matching prevents `color` from matching inside `background-color`.

A temporary test-side transformation swapped foreground/background references in the observed rule
text without changing root bindings or production source. The old assertions passed all seven steps;
the strengthened assertions failed all seven at the declaration mapping. The control was removed,
then the owner check and focused **6 suites / 45 steps / 0 failures** passed again in **2s**; the
scoped-style suite took **58ms**. Exact-file lint/format checks passed for all ten extant
source/test files, and `git diff --check` passed. No browser rerun, new suite, or permanent test
harness was added. The test's pre-change recovery copy is
`.tmp/consumer-scoped-styles.before-reference-mapping.test.tsx`.

## Lifecycle pilot preparation evidence

Step 2 prepares Text.Label + Prose.Manuscript; it does not implement either consumer. Baseline HEAD
was `ce341a391`. Relevant template, owner, and consumer source had no worktree delta. The
preparation kept ActionProbe and the remaining inventory outside the pilot and assigned a separate
future arc item to that remaining migration. No staging, commit, source migration, or dependency
refresh occurred.

### Authored/embedded parity and generated entrypoints

Personally executed from `code/-tmpl`:

```sh
deno task test --trace-leaks src/-tests/-m.mod.ui.parity.test.ts .tmp/-ui-lifecycle-entrypoints.test.ts
```

Observed **2 suites / 4 steps / 0 failures in 1m45s**: three parity steps and one generated check
step. The named probe path in that historical command was subsequently retired; it is not a current
runnable command. The existing parity test covered both UI templates' specimen/debug/type files,
plain UI/styles, `pkg/src/common/t.ts`, and the package UI library barrel.

Artifact attribution:

- `code/-tmpl/src/m.tmpl/-bundle.json` blob: `78471c59ca64f13434f00f4499c4e63673a3eafa`.
- Authored plain `-spec/-SPEC.tsx` blob: `6c087230f26a4fa4682a4818f94b9dbc7ca13aa4`.
- Authored controller `-spec/-SPEC.tsx` blob: `8384f2ee167d8d30407d7f8472dd43004a296f97`.
- `makeTmpl` materialized the embedded `repo`, `pkg`, `m.mod.ui`, and `m.mod.ui.controller`
  products. Existing package/component initializers named the package
  `@fixture/lifecycle-entrypoints` and components `LifecyclePlain` and `LifecycleController`.
- Generated package at execution:
  `/var/folders/7n/9zpvp0kn44b4stg0zt55j8jr0000gp/T/workspace-16704b8aa56ed7c2/code/example`. Normal
  probe cleanup removed its temporary workspace after the check; it is not a retained app.

The generated package's existing `deno task check` ran with these explicit additional targets:

- `src/ui/LifecyclePlain/-spec/-SPEC.tsx`
- `src/ui/LifecyclePlain/-spec/-SPEC.Debug.tsx`
- `src/ui/LifecyclePlain/-spec/-t.ts`
- `src/ui/LifecycleController/-spec/-SPEC.tsx`
- `src/ui/LifecycleController/-spec/-SPEC.Debug.tsx`
- `src/ui/LifecycleController/-spec/-t.ts`
- `src/common/t.ts`

All were visibly checked with no type errors. The task also checked its normal generated source,
script, and Vite-config targets. The probe asserted byte-identical generated package `deno.json`
before and after the check. No template, bundle, generated source, or check-task correction was
needed.

Dependency authority was localized using the existing `TmplTesting.LocalRepoAuthorities.rewrite`
helper, with the current workspace import map, package authority, and exported source modules:

- `@sys/ui-dev/react/devharness` →
  `/Users/phil/code/org.sys/sys/code/sys.ui/ui-dev/src/ui.react.devharness/mod.ts`
- `@sys/ui-dev/react/devharness/t` →
  `/Users/phil/code/org.sys/sys/code/sys.ui/ui-dev/src/ui.react.devharness/types.ts`
- `@sys/ui-react` → `/Users/phil/code/org.sys/sys/code/sys.ui/ui-react/src/mod.ts`
- `@sys/ui-components/react/dev` →
  `/Users/phil/code/org.sys/sys/code/sys.ui/ui-components/src/ui.react/dev/mod.ts`

Harness and Dev-control mappings were asserted against `import.meta.resolve`; the receipt printed
all four mappings. This closes the named generated lifecycle-entrypoint evidence gap against these
workspace dependencies. It does not prove published dependency compatibility, controller Strict Mode
replay, consumer adoption, storage durability, or browser paint. No browser/build run was performed.

The one-off test was copied exactly to `.tmp/ui-lifecycle-entrypoints.step2.probe.ts`, then removed
from `code/-tmpl/.tmp/`. The recovery copy is outside discovery/commit scope and retains its
original relative imports; it is evidence, not a directly executable fixture at the new location. Do
not add this 1m45s materialization/check pass to permanent migration CI or repeat it absent changed
inputs. After retirement, the existing parity task alone passed **1 suite / 3 steps / 0 failures in
42ms**.

### Unchanged consumer baseline and proof allocation

Personally executed from `code/sys.ui/ui-components`:

```sh
deno task test --trace-leaks src/ui.react/ui/Text.Label/-test/-spec.test.tsx src/ui.react/ui/Prose.Manuscript/-test/-.test.ts
```

Observed **2 suites / 4 steps / 0 failures in 658ms**. This is pre-migration behavior evidence:
Text.Label's three control/hydration/composition steps and Manuscript's one API step. It is not
attachment or detached-silence proof. It also does not establish storage isolation: the existing
Label test uses global `localStorage`, which `DomMock.init` does not replace. The historical PASS
stands, but must not be described as an isolated-storage run. Install explicit isolation before
future consumer runs; this reconciliation did not rerun that baseline.

Source inspection found two details that constrain the pilot:

- `LocalStorage.immutable` may seed missing serialized defaults at construction and uses a keyed
  registry. An inert attachment owner must prevent reactive persistence acquisition, not forbid this
  existing initialization write or promise a fresh read for every factory.
- Text.Label currently omits subject size and applies its initial traceline after theme setup;
  Manuscript uses `size('fill')` with the harness's default margin. Neither should inherit the
  template's `[360, null]` size. Theme-only synchronization and redraw must remain separate.

The plan's seven-path pilot boundary allocates permanent proof to the existing Text.Label tests, one
small integration file for the two actual suites, and one thin shared test fixture. Lifecycle
mechanism tests remain at the owner; one representative consumer sharing check is enough. The
planned consumer assertions and negative controls have not been implemented or run. No consumer
source or retained test was changed in this preparation pass.

### Pilot preparation review and reconciliation

The human supplied a bounded blind-review report with **GO for this preparation contract**, no
material blockers, and no implementation or Git authorization. The prompt recommended `gpt-6.1-sol`
at `high`; the supplied report does not independently identify its actual runtime model/effort. Its
final implementation recommendation is prospective, not reviewer provenance.

The reviewer reported source/history inspection at `ce341a391` and a passing `git diff --check`; no
tests, probes, browser runs, or materialization were executed in that review. Its failure sequences
were hypothetical wiring mistakes, not observed failures. The report supports the existing
owner/consumer proof split and leaves published compatibility, browser behavior, and consumer
adoption unproven.

Reconciliation retained the design and accepted these source-grounded clarifications:

- `code/sys/std/src/m.Testing.DomMock/u.polyfill.ts` installs DOM globals but not `localStorage`.
  Label's existing test accesses global storage. Explicit installation/restoration of isolated
  storage belongs in pilot test setup before store/factory access, not in the production owner.
- `code/sys.ui/ui-dev/src/ui.react.devharness/u/m.Ctx/Ctx.Props.Subject.ts::size` defaults fill
  margins to **50**. Preserve Manuscript's omitted margin rather than adding an explicit override.
- `code/sys.ui/ui-dev/src/ui.react.devharness/u/m.Theme/mod.ts::Theme.signalEffect` is the current
  navigation target, not `u.signalEffect.ts`. Label's initial traceline override must not be
  reapplied on later theme changes; retain `Theme.background` behavior.
- Keep the shared fixture limited to controller/storage setup actually reused by integration and
  Label's attached control test. The seven-path boundary is not a quota. Retain existing assertions
  and count projection attempts where storage deduplication could hide duplicate ownership.

These source surfaces were reopened during reconciliation. No production change or additional
runtime proof was needed for the documentation corrections. No further review was commissioned; a
readiness check and explicit implementation authorization remain separate.

## Consumer lifecycle pilot verification

Scope: Text.Label + Prose.Manuscript, source baseline `d9d5e9cf7`. The seven-path source/test unit
in the governing plan uses factory-local `Spec.attachments({ shared })` and one attachment per
specimen init. Shared persistence retains the existing field-by-field projection; host theme and
redraw are separate effects. Label's traceline override is an initial-only attachment effect, after
theme setup. No component UI/styles/fonts, Samples, owner implementation, package configuration,
template, bundle, dependency, or other specimen was changed.

### Executed proof

Initial implementation receipt, before fixture refinement and suppression removal. Personally
executed from `code/sys.ui/ui-components`, after restoring both negative controls and formatting:

```sh
deno task test --trace-leaks src/-test/-specimen-lifecycle.test.tsx src/ui.react/ui/Text.Label/-test/-spec.test.tsx src/ui.react/ui/Prose.Manuscript/-test/-.test.ts
deno task check --quiet
```

Observed **3 suites / 6 steps / 0 failures in 1s**. The new integration suite contains two consumer
journeys and took **138ms**. The three existing Label control/hydration/composition steps and the
unchanged Manuscript API step passed. The package check passed; exact-file lint and fmt checks
passed for all seven touched source/test files. `git diff --check` passed.

- The integration suite dynamically imports each actual specimen, initializes it, and loads/runs it
  through the public harness controller. Registered subjects are rendered with `TestReact`;
  component identity/content and context layout are checked without an owner-internal import or
  production test seam.
- Label pins inert reactive persistence acquisition, unspecified/inherited subject size, repeat-init
  redraw ownership, shared signal identity and one projection across two hosts, independent reset/
  disposal, detached redraw/storage/paint silence, and reconnect projection over stale preferences
  while preserving unrelated fields. Its initial traceline is **0.03**; later Dark theme changes use
  the harness's **0.08**, not the initial override.
- Manuscript pins Light/debug defaults, fill layout with margin **[50, 50, 50, 50]**, actual subject
  content, repeat-init ownership, custom paint across unrelated knobs, live debug-reset identity and
  serialized defaults, harness reset/reconnect, and isolation of a replacement specimen from retired
  signals. Shared-host machinery is not repeated for this consumer.
- The shared fixture installs an isolated HappyDOM `localStorage` before store/factory access and
  restores its previous global descriptor. Projection monitoring wraps/restores the public ref's
  `change` method, observing attempts before immutable deduplication. No private registry access or
  ambient HOME-backed storage is used. Label's original assertions remain intact; its control case
  acquires persistence through a real context whose disposal retires the attachment.

### Sensitivity and residue

After correcting test-fixture typing, the pre-migration runtime run failed both new consumer steps:
Label acquired persistence during factory creation (**1**, expected **0**), while Manuscript
acquired no projection at first attachment (**0**, expected **1**). The migrated focused command
then passed. A test assertion was corrected to distinguish an omitted size from an own property set
to undefined; production layout was not changed to satisfy it.

Two further source controls were executed independently against the migrated consumers:

1. Omit Manuscript's shared projection: its first-attachment attempt assertion failed (**0** versus
   **1**); Label still passed.
2. Move Label's theme effect outside attachment ownership, preserving initial traceline setup: its
   detached-host paint assertion failed; Manuscript still passed. Explicit paint observations keep a
   silent style leak from hiding behind successful redraw/storage counters.

Both controls were restored before the final green run. Recovery copies remain outside discovery/
commit scope at `.tmp/ui-components-lifecycle.manuscript.before-projection-control.tsx` and
`.tmp/ui-components-lifecycle.label.before-escape-control.tsx`; the seven pre-format copies use
`.tmp/ui-components-lifecycle.prefmt.*`. No temporary probe, extra task, permission preset, browser
harness, migration registry, or duplicated owner exception/reentrancy matrix was retained.

Exact-file lint found pre-existing specimen issues. The touched Manuscript files now use a type-only
React import, omit an unused type import, and use an equivalent literal JSX attribute. At this
intermediate stage, two local `require-await` suppressions preserved the async contract while making
targeted lint pass. Those directives were removed during final closure below; no fake await, factory
API change, or package-wide lint relaxation was introduced.

Proof limits: the React receipt renders registered subjects, not the entire Harness UI or browser
computed paint. Owner-mechanism evidence remains historical and unchanged. No browser, generated
artifact, published dependency, storage durability, or remaining-consumer proof is claimed. The
supplied earlier blind review covered preparation only; this initial receipt predates the supplied
post-implementation review below. No staging, commit, or other Git mutation was performed.

### Fixture refinement and async-boundary review

The later human-requested same-thread review removed the name-based/cache-busted loader, both
`Time.wait(35)` calls, and the `closeDom` wrapper. Tests use literal specimen imports after storage
setup, retain explicit suite initialization, and await `DomMock.unpolyfill()` directly. All behavior
assertions remain. Controller disposal cancels pending debounced prop flushes; raw transport
observation remains live until fixture disposal so late redraws cannot disappear behind a closed
controller observation.

The proposed transport narrowing to `DevEvent` failed type checking (`TS2345`): `EventBus.fire`
accepts general events. A temporary compile-time probe then confirmed that the original inferred
parameter was exactly the public base `Event`, not `any`. The retained `Rx.subject<Dev.Event>()` is
an explicit named-type simplification, not a new type-safety guarantee. The probe passed **1 suite /
1 step** after correcting its assertion-helper usage, then was removed; no diagnostic assertion or
type cast was retained.

Label's initial traceline callback was also grouped immediately after theme setup and before redraw,
removing its explanatory comment without adding a reactive dependency. Before suppression removal,
the focused command passed with leak checks: **3 suites / 6 steps / 0 failures in 1s**, integration
suite **64ms**. Package `deno task check --quiet`, exact-file lint/format for all seven source/test
paths, and `git diff --check` passed. No new browser, owner, or negative-control run is claimed
here.

The recommendation to make the factories synchronous was withdrawn after inspecting concrete setup
consumers: Automerge's `ui.Document/-spec/-SPEC.Debug.tsx` and
`ui.Repo/-spec.worker/-SPEC.Debug.tsx` await `spawnUiRepoWorker()` before returning `debug.repo`.
`src/ui/-test.ui.repo.ts` delegates to `Crdt.Worker.Client.spawn`; `src/m.worker/u.client.spawn.ts`
awaits worker readiness and the attach handshake. Both callers use `await createDebugSignals()`.
These paths are under `code/sys.driver/driver-automerge`; no worker was launched in this review and
its resource ownership was not audited. This evidence supports a stable promise-based setup
contract, not moving prerequisites into non-awaited attachment effects.

### Blind-review disposition and final verification

The human supplied a post-implementation blind review of the seven-file pilot and workbook. It
supported the ownership design and test sufficiency, and requested changes solely for the two added
suppressions, proposing a shared lint-policy exclusion. Actual reviewer model and effort were not
verified. Its reported checks are supplied evidence, separate from the executions here.

The comment-noise finding was accepted; requiring workspace policy expansion was rejected after
baseline inspection. Both factories were already async without await. The package check runs
`deno check`, and root `ci` does not include the separate `lint` task. Direct linting of untouched
ActionProbe reproduces `require-await`; this is not a new lifecycle failure. With human approval,
the two suppressions were removed while preserving async factories, caller awaits, and `Awaited`
types. No root configuration, template, bundle, or additional lifecycle machinery was changed.

A subsequent same-thread TMIND readability pass named DOM results, async results, and fresh
per-phase context observations before assertions. Positional counter tuples became named counts with
separate assertions. The setup hook is a formatter-stable, void-returning one-liner. Expected values
and behavioral coverage remain unchanged; render disposal scopes and teardown ordering are
preserved. No assertion framework or lifecycle helper was added. This refinement was not a second
blind review.

Final checks against the pilot worktree at HEAD `4e2a00783`, personally executed after suppression
removal and test-readability refinement:

- The focused command above passed with leak checks: **3 suites / 6 steps / 0 failures in 1s**;
  integration suite **61ms**. Package `deno task check --quiet` passed.
- Exact seven-file formatting passed. Exact seven-file lint exited **1** with **two** diagnostics:
  `require-await` on `createDebugSignals` in Label and Manuscript, with no other findings. These
  inherited diagnostics are explicitly accepted for this pilot; lint is not reported as green.
- `git diff --check` passed.
- No fresh browser, worker, generated-artifact, owner-suite, or sensitivity-control run is claimed.
  No Git mutation was performed. Plan records remain separate from the seven-file source unit.

The material review finding is resolved under this bounded disposition. Broader lint-policy work is
not a pilot prerequisite, and subsequent migrations must distinguish inherited diagnostics from new
regressions rather than add lint appeasement.

## ActionProbe attachment proof

Post-commit inspection of reachable `f2a31856b` confirmed the seven-file diff below, including the
short regression, shared fixture, UI test barrel, and both pilot import-only updates. The component
worktree matched that commit. This was Git/source review, not a new test run; the runtime results
below remain the executed pre-commit receipt. The opening arc records the landing identity.

Against source baseline `1035f21b7`, the seven-file proof unit is ActionProbe's specimen/debug pair
and local test, the shared specimen fixture, the UI test barrel, and import-only updates to Label's
specimen test and the shared pilot integration. The factory-local projection owns only
theme/debug/env/actOn/sizeMode. One attachment owns theme, size-mode, and redraw effects; explicit
`resultVisible()` / `reset()` persistence and React-owned work remain unchanged.

The initial broader migration test passed **6 suites / 40 steps** and exercised the rendered Result
click, defaults/layout, and seeded preference preservation. Its eager-factory and escaped-theme
negative controls failed as intended. That proof remains historical evidence; it is not a reason to
retain a permanent configuration catalogue.

The reduced local test is one short journey: automatic effects operate, retire, and reconnect;
detached commands persist without reactivating them. Retained signal identity and
stale-versus-current size preference distinguish reconnect from factory recreation. The existing
fixture gains setup and observation composition, not transplanted assertions: isolated storage
precedes literal suite loading, cleanup is awaited, size is cloned, and paint/counters are captured
by value. The loader supplies the real suite; the fixture never constructs its attachment wiring.
Existing pilot assertions and Signals tests remain unchanged. The new ActionProbe journey no longer
mounts the Result or repeats its DOM checks.

All three fixture consumers now import through `src/ui.react/-test.ts`; that barrel is the only
remaining direct import of the fixture file. The fixture still imports the lower package test
barrel, so the export adds no upward cycle and does not place UI harness helpers in the package-wide
toolkit. `DevCtx.redraw` was checked in `code/sys.ui/ui-dev/src/ui.react.devharness/t/t.ctx.ts` and
its context implementation: it returns `Promise<void>`. **Superseded callback-style guidance:** the
original pass retained block-bodied `void ctx.redraw()`. Workbook rule 8 now requires plain
`ctx.redraw()` inside a block; expression-bodied callbacks use `void` only when a returned value
must be discarded. Neither form handles promise rejection. The landed ActionProbe and authored UI
templates are ownership examples, not current callback-form exemplars; correcting those sources
requires separate authorization.

Personally executed after reduction:

- Omitted shared projection: failed at persisted size, **fill**, expected **auto**.
- Escaped theme effect: failed at the retired observation equality.
- Omitted `persist: store` from action construction: failed at the detached visibility command,
  **undefined**, expected **{ resultVisible: false }**.
- All three temporary controls were restored before final verification; source behavior is unchanged
  by this test refinement.
- After import-lane adoption, the nine-file command recorded below passed **9 suites / 45 steps / 0
  failures**, **3s**; the ActionProbe journey took **71ms**. This includes all ActionProbe tests,
  pilot integration, Label behavior, Manuscript API, and a separate UI toolkit consumer
  (`src/ui.react/dev/-test/-exports.test.ts`). Negative controls were not repeated for the
  import-only changes.
- `deno task check --quiet`, exact seven-source-file `deno fmt --check`, and `git diff --check`
  passed.
- Exact seven-file lint exited **1** with the same four inherited Debug findings:
  `verbatim-module-syntax`, `require-await`, and two `jsx-curly-braces`. No test/fixture/barrel
  findings, suppressions, dummy work, or lint-policy changes.

Executed command from `code/sys.ui/ui-components` (relocated from the plan during consolidation):

```sh
deno task test --trace-leaks src/ui.react/ui/ActionProbe/-test/-spec.test.tsx src/ui.react/ui/ActionProbe/-test/-m.Signals.test.ts src/ui.react/ui/ActionProbe/-test/-ui.keyboard.test.tsx src/ui.react/ui/ActionProbe/-test/-m.Renderer.test.ts src/ui.react/ui/ActionProbe/-test/-.test.ts src/-test/-specimen-lifecycle.test.tsx src/ui.react/ui/Text.Label/-test/-spec.test.tsx src/ui.react/ui/Prose.Manuscript/-test/-.test.ts src/ui.react/dev/-test/-exports.test.ts
deno task check --quiet
```

This is real-suite/controller proof plus the existing React tests, not fresh browser/computed-paint,
worker, template, generated-artifact, or owner-suite proof. No Git mutation was performed; plan
records stay separate from the seven-file source/test unit.

## Anchor attachment proof

Against `f2a31856b`, the pre-retirement five-source-file proof included Anchor's specimen/debug
pair, its existing examples/sample test setup, and one short real-suite lifecycle test. The
synchronous factory, signal identity, defaults, storage key/fields and legacy examples precedence
remain intact. Shared projection retains deletion of legacy flags. One attachment owns theme,
initial traceline/footer setup, and redraw; explicit undefined size preserves the prior size clear.
Footer rendering still reads the current theme as host chrome. Controls, Root, StandardLink, styles,
shared fixtures and public APIs are unchanged.

The initial migration retained existing examples/sample assertions; the later sample-suite pruning
is recorded below. Those suites install isolated storage before factory access and dispose
controller-owned hosts per test; the legacy-case loop also disposes each factory attachment before
seeding the next case. Reopened factories are hydration observations, not live persistence owners.
The actual-suite journey supplied migration-time ownership/wiring proof. Its subsequent retention
review below supersedes the initial judgment that its short length and fault sensitivity justified
keeping it. No fixture abstraction was added.

Pre-retirement execution from `code/sys.ui/ui-components`, after restoring all temporary controls:

```sh
deno task test --quiet --trace-leaks src/ui.react/ui/Anchor/-test
deno task check --quiet
```

- **12 suites / 98 steps / 0 failures**, approximately **6s**; the lifecycle journey took **23ms**.
- Exact five-source-file `deno fmt --check` and `git diff --check` passed.
- Exact-file lint exits **1** solely for three inherited sample-test findings:
  `no-inner-declarations` and two `require-await`. No suppressions or lint-policy changes.
- Omitting the shared projection failed the new journey: expected `Light`, received `Dark` storage.
- Moving the theme effect outside the attachment failed the retired observation equality.
- Omitting redraw tracking failed the attached redraw assertion: expected **2** to exceed **2**.
- All three controls were restored before that full test/type-check/format run.

### Retention decision and post-retirement proof

The human rejected permanent configuration-preservation assertions and authorized retirement of
`src/ui.react/ui/Anchor/-test/-spec.test.tsx`. The file was removed, not hidden in another test or
helper. No helper was exclusive to it: the unchanged `specimenFixture` still serves ActionProbe. The
retained four-file source unit is Anchor's specimen/debug pair and its existing examples/sample test
adaptations. Those existing assertions protect controls, persisted preferences, and legacy
normalization; no new permanent test was retained.

The playbook now defaults ordinary migrations to temporary actual-suite proof, justified permanent
coverage by exception, and proof recording/removal/reverification before the same-pass handoff. This
deliberately gives up ongoing per-Anchor lifecycle-wiring coverage; owner tests prove the mechanism,
not that consumer's wiring. The executed probe and negative controls above remain historical
migration evidence, not part of the retained test count.

After retirement, from `code/sys.ui/ui-components`:

```sh
deno task test --trace-leaks src/ui.react/ui/Anchor/-test
deno task check --quiet
```

- **11 suites / 97 steps / 0 failures**, approximately **8s**, with leak checks.
- Package type-check, exact four-source-file formatting, and `git diff --check` passed.
- Exact four-file lint exits **1** only for the same three inherited sample-test findings.
- No new fixture, source suppression, package/configuration change, or orphaned probe import
  remains.

This is historical actual-suite proof plus fresh retained React regression checks, not fresh
browser/computed-paint, worker, generated-artifact or owner-suite proof. Same-thread review, not a
new blind review. No Git mutation was performed; the opening arc remains the landing ledger and plan
artifacts remain separate from the four-file source unit. Bullet and BulletList were not changed.

### Sample-suite retention review

The human then authorized a TMIND review and pruning of the existing
`Anchor/-test/-spec.samples.test.tsx`, not just retirement of the new lifecycle probe. Same-thread
review compared the sample assertions with `Anchor/-test/-ui.Link.test.tsx`, `-ui.mono.test.tsx`,
`-ui.truncate.test.tsx`, and `ui.react/dev/m.Link/-test/-ui.test.tsx` and
`ui.react/dev/m.List/-test/-ui.test.tsx`. This is not a blind review or a whole-package test audit.

The sample suite now has five cases rather than twelve:

- Native/semantic preset transitions clear incompatible persisted fields and switch real controls.
- Dev.Link resource choices preserve omitted defaults versus explicit opt-out through reopening. The
  Root-to-Dev.Link prop boundary earns an assertion because omission changes default behavior; this
  is not a cosmetic renderer-identity check.
- Exploration preferences survive preset changes and truncation toggles; reset restores the prior
  default preferences without copying a configuration catalogue into the test.
- Legacy hydration retains a non-default saved destination and supplies missing controls without
  inventing a width constraint.
- Single-sample typography controls do not alter either fixed comparison view.

Removed the complete preset table, exact separator spacing, two-column/class-name assertions,
repeated icon/CSS matrices, and duplicated list keyboard/selection exercises. Component and Dev
adapter tests retain their own behavior coverage. The sample suite no longer certifies every
preset's configuration; that is a deliberate retention choice. No assertion matrix was moved into a
helper. Existing TestReact disposal owns unmounting; tests use scoped disposal and the same shared
fixtures.

Three temporary controls failed independently in the reduced suite:

- Retaining `p.link` when a native preset is selected failed the persisted-link absence assertion.
- Clearing `p.maxWidth` when a preset omits it failed the preserved-width preference assertion.
- Treating resource `none` as omission failed the explicit resource-property assertion.

All controls were restored before final verification. Git diff inspection confirmed both
`Anchor/-spec/-ui.Samples.tsx` and `-ui.Root.tsx` unchanged. No component, shared fixture, package,
or lint-policy change remains from pruning.

Final execution from `code/sys.ui/ui-components`:

```sh
deno task test --trace-leaks src/ui.react/ui/Anchor/-test src/ui.react/dev/m.Link/-test/-ui.test.tsx src/ui.react/dev/m.List/-test/-ui.test.tsx
deno task check --quiet
```

**13 suites / 105 steps / 0 failures**, approximately **7s**, with leak checks. The reduced sample
suite's five cases took **407ms** in that run. Package type-check, exact four-source-file
formatting, exact four-source-file lint, and `git diff --check` passed. The three inherited lint
findings in the sample suite disappeared with the removed code; no suppressions were introduced. The
earlier 11/97 result is an intermediate receipt, not the final retained-suite count.

### Test responsibility names

The human requested filename-only moves after pruning:

- `Anchor/-test/-spec.samples.test.tsx` → `Anchor/-test/-spec.subject-controls.test.tsx`
- `Anchor/-test/-spec.examples.test.tsx` → `Anchor/-test/-spec.view-mode.test.tsx`

The moved contents are unchanged from the pruning receipt. No additional test removal or production
terminology/storage change is included. Earlier filenames above identify the historical proof.

After both moves, `deno task test --trace-leaks src/ui.react/ui/Anchor/-test` passed **11 suites /
90 steps / 0 failures**, approximately **5s**. Package `deno task check --quiet`, exact
four-source-file formatting/lint, and `git diff --check` passed. The previous 13/105 run
additionally included the two unchanged Dev adapter suites; those were not rerun for filename-only
moves. Nothing was staged or committed.

The human then requested removal of redundant `void` from Anchor's block-bodied redraw callback;
`ctx.redraw()` remains non-awaited and the effect callback synchronous. The same Anchor test command
passed again at **11 suites / 90 steps / 0 failures**, approximately **5s**, followed by package
check and exact four-source-file formatting/lint. No additional refinement or Git mutation was
performed.

### Attachment factory shape

Anchor's factory now matches the authored UI template: destructure `attach` from a standalone
`Spec.attachments` declaration after `props`/`p`, keep local `listen`/`reset`, and return
`{ props, listen, reset, attach }`. The inline owner/API chaining and redundant `api` variable are
gone. Legacy flag deletion is unchanged from the source baseline: it removes `focusExamples` and
`linkExamples` after hydration normalizes them to `examples`. The view-mode legacy test retains
precedence and deletion assertions. The workbook records this factory shape and compatibility rule.

After the refactor, from `code/sys.ui/ui-components`:

```sh
deno task test --trace-leaks src/ui.react/ui/Anchor/-test/-spec.subject-controls.test.tsx src/ui.react/ui/Anchor/-test/-spec.view-mode.test.tsx
deno task check --quiet
```

**2 suites / 9 steps / 0 failures**, with leak checks, followed by package check, exact
four-source-file formatting/lint, and diff checks. Earlier full Anchor 11/90 and expanded 13/105
receipts remain separately scoped. No Git mutation was performed.

## Bullet and BulletList attachment proof

Source baseline: `cf117701f`. The pair has separate ownership policies, not a shared implementation:

- Bullet keeps its synchronous ephemeral factory, existing signal defaults and reads, and no storage
  or reset API. `const { attach } = Spec.attachments()` owns only subject registration, theme and
  redraw. The subject still clears inherited size explicitly and uses grid.
- BulletList keeps its async factory, retained signals/store ref, storage key, fallback defaults,
  field-wise projection, and unrelated stored values. Its shared attachment generation owns
  automatic persistence. Subject registration, theme (including the existing light subject
  background), reactive width, and tracked redraw belong to one attachment per init with separate
  effect dependencies.
- Both use the standalone destructured `attach` shape. Component implementations and Root are
  unchanged. That pass retained existing BulletList control assertions while adapting setup to
  isolate storage and dispose host attachments. This records its scope, not a lasting justification
  for every retained assertion. The reopened factory is read-only/detached, not a second automatic
  writer.

### Temporary proof and controls

The temporary actual-suite file `src/-test/-bullet-attachments.migration.test.tsx` exercised both
factories through the real host/controller adapter. Bullet used host-only mechanics, without adding
storage to its factory. BulletList used the existing storage/projection/specimen fixtures unchanged.
The probes checked sync versus promise-returning setup, absence of detached automatic projection,
repeat-init replacement, size clearing/reactive width, tracked redraw, reset/disposal silence,
retained signal identity and state on reconnect, and retention of an unrelated stored field. This is
not a zero-storage-IO construction guarantee.

The first combined run exposed a probe error: a guessed literal key did not observe the package's
actual display-name-derived storage key. The probe was corrected to use `STORAGE_KEY.DEV`;
production behavior did not change. After correction and again after restoring all controls:

```sh
deno task test --trace-leaks src/-test/-bullet-attachments.migration.test.tsx src/ui.react/ui/Bullet/-test src/ui.react/ui/BulletList/-test
deno task check --quiet
```

From `code/sys.ui/ui-components`: **10 suites / 34 steps / 0 failures**, approximately **4s**, plus
package check and exact five-source-file formatting.

Four controls ran independently against the temporary proof and were restored through targeted
edits:

- Omit BulletList's theme projection: persisted theme remained `Dark` instead of `Light`.
- Nest an unmanaged Bullet theme effect without returning its cleanup: post-disposal
  host-observation equality failed.
- Omit BulletList redraw tracking: `expected 2 to deeply equal 3` after the font-size change.
- Omit BulletList's width effect: size remained width 180 after changing the width signal.

### Retention, final validation, and callback rule

The temporary file was removed in the same pass. No helper was added or changed, and no new
permanent per-specimen lifecycle test was retained. These ordinary migrations do not earn permanent
wiring matrices merely because their probes detect faults. The retained component/control suites
protect existing behavior, not every consumer's attachment wiring; the broader wiring proof is
historical.

The human clarified the arrow rule: expression bodies are allowed only when the entire arrow fits on
one formatted line; multiline expressions MUST use a block with explicit `return` when needed, even
for a single expression. Bullet's multiline JSX renderer now uses a block and explicit return.
BulletList's width effect remains `() => void ctx.subject.size([p.width.value, null])`; short test
hooks/callbacks retain expression bodies. Multi-statement tracking/redraw keeps a block without
redundant `void ctx.redraw()`. Workbook rule 8 explicitly prohibits multiline expression-bodied
arrows and requires checking the formatted diff. This supersedes the earlier, insufficient "blocks
only for two or more statements" rule. The storage-free `Spec.attachments()` shape remains.

Final retained validation from `code/sys.ui/ui-components`:

```sh
deno task test --trace-leaks src/ui.react/ui/Bullet/-test src/ui.react/ui/BulletList/-test
deno task check --quiet
```

**9 suites / 32 steps / 0 failures**, approximately **3s**, with leak checks. Exact five-source-file
formatting and `git diff --check` pass. Exact-file lint reports six inherited diagnostics: Bullet's
React import (`verbatim-module-syntax`), BulletList's promise-returning factory (`require-await`),
and four async React act callbacks (`require-await`). No new suppression, dummy await, or policy
change. No fresh browser/computed-paint, owner-lifecycle, worker, template, or generated-artifact
run is claimed. The opening arc alone records landing. No Git mutation was performed; pause with the
human before expanding the cohort.

## Playbook review adjudication and renderer follow-up

The human supplied an independent DMIND review against `591948541`. Its report inspected source and
history but ran no tests or probes; reviewer runtime identity was not verified. Its three bounded
findings were accepted after source/document inspection:

- Older template/ActionProbe callbacks conflict with current form requirements. Workbook rule 8 is
  authoritative for new work; those sources are delimited as ownership examples, and the earlier
  block-bodied `void` discussion is explicitly superseded. No template or ActionProbe change is
  authorized by this correction.
- The pair's unchecked row and stale next-unit narrative obscured the stopping point. The opening
  arc now records its verified landing. At the human's subsequent request, one complete specimen
  checklist sits directly below the arc, followed by the re-entry boundary and workbook; the pilot
  and remaining-specimen group headings were removed without changing dispositions. Repeated
  completed-unit commands/results live here, with concise contract summaries in the plan. The
  remaining 56 candidates still require human selection before expansion.
- Historical assertion preservation is not retention authority. Workbook rule 4 remains unchanged.
  The cited BulletList separator/heading assertions and Anchor view-mode style/spacing assertions
  have not been adjudicated individually as lasting requirements or pruned. Their survival is not an
  S-tier attestation; any already-landed test cleanup requires separate consumer authorization.

The ownership model, temporary-proof default, fixture boundary, and exception stopping rule are
unchanged. This disposition does not claim independent reproduction of historical negative controls.

The human separately authorized one source follow-up: Bullet's multiline named object renderer uses
`render() { return (...); }`, not `render: () => { ... }`. Workbook rule 8 now distinguishes named
object methods from anonymous callbacks: short expression arrows stay on one line; multiline named
object callbacks use methods; anonymous multiline callbacks still use block-bodied arrows. Preserve
lexical `this`/`arguments` contracts rather than silently changing behavior during conversion. The
follow-up was initially proposed as
`refactor(ui-components): use method syntax for Bullet specimen renderer`. Subsequent Git
reconciliation established that the pair's reachable landing includes it; the plan preserves that
scope mapping rather than a fictitious pending commit. No other source or test changes were part of
the callback-form pass.

Follow-up validation from `code/sys.ui/ui-components`:

```sh
deno task test --trace-leaks src/ui.react/ui/Bullet/-test
deno task check --quiet
```

**1 suite / 1 step** passed, along with package check, exact renderer-file formatting/lint, and diff
checks. The retained Bullet test is a component smoke test, not a fresh actual-suite lifecycle
probe. Source inspection confirms the one-line method-syntax change uses neither `this` nor
`arguments`. No tests were added or removed. Documentation checks preserve the canonical opening
block despite the formatter's conflicting identity-header output. No Git mutation was performed.

### BMIND pause reconciliation

At reachable HEAD `6d4d9c028`, the inspected five-file commit contains the Bullet/BulletList
attachment migration, disposable control-test setup, and Bullet's `render()` method correction. Its
exact subject remains
`fix(ui-components): bind Bullet and BulletList specimen effects to attachments`. The opening arc
was repaired from the earlier observed `591948541` identity; that earlier hash in the supplied
review above identifies its historical review baseline, not current landing authority. All other
checked arc identities match the inspected reachable history. The component worktree matches HEAD
and the index is empty. Plan/evidence edits remain uncommitted workflow records; unrelated
dirty/untracked work was left untouched.

The return point is human selection of a bounded unit from the 56 remaining candidates, then fresh
source/ownership assessment under the workbook. No next cohort is authorized. This reconciliation
ran no tests, changed no source, and performed no Git mutation; prior runtime receipts retain their
original scopes. The setup-and-learning milestone establishes a reusable process, not completion or
pre-approval of the remaining inventory or deferred template/test cleanup.

## Button family attachment proof

Bounded unit: `fix(ui-components): bind Button family specimen effects to attachments`, selected and
authorized by the human after its ready check. Baseline HEAD was `7538076c8`; inspected component
paths were clean before this pass. Scope is Button, Buttons.Icons, and Buttons.Switch only, plus
Button's affected reset/view tests. No component implementation, dependency, public API, template,
ActionProbe, or sibling-consumer test changed.

- All three factories remain synchronous. Button and Icons retain hydration/storage keys and
  field-wise projection, now in `Spec.attachments({ shared() { ... } })`. Button retains legacy view
  fallback, false/zero values, reset signal identity, and serializable fallback for transient
  enabled/opacity callbacks. Unrelated stored fields survive projection.
- Switch uses `Spec.attachments()` without persistence/reset. Its theme-name signal, independent
  color selection, derived palette getter, update method, and controlled toggle remain intact.
- Each actual suite attaches its existing explicit size clear, grid, renderer, theme background, and
  tracked redraw. Button/Icons retain subject-Light alpha 1; Switch leaves subject paint untouched.
  Theme and redraw dependencies remain separate. Named multiline renderers use methods; the short
  Icons click logger uses an expression arrow. Independent React redraw hooks are unchanged.

### Temporary proof and restored controls

The temporary `src/-test/-button-attachments.migration.test.tsx` imported the actual three suites
and used existing storage/projection/host fixtures, not reconstructed attachment wiring. It covered
inert construction (projection attempts, not a zero-storage-IO claim), synchronous setup, same-host
replacement, controller reset/load retirement, disposal, reconnect without rehydration, retained
signal refs/state, and detached paint/redraw/projection inertness. Button/Icons also exercised two
contexts sharing one automatic projection, last-detach behavior, and unrelated storage fields.
Consumer-specific observations included Button's callback normalization/view forwarding, selected
Icons renderer, and a mounted actual-suite Switch toggle plus palette changes. These are migration
receipts, not retained layout/renderer-identity contracts.

Initial probe development found nullable JSON result types and an incorrect white-Light-host
assumption. Source inspection confirmed the Light host restores the harness's faint tinted default;
the probe was corrected without changing production paint. The real toggle logger was temporarily
captured only around the probe click to avoid dumping the DOM event; it was restored in `finally`.

Each negative control was run independently, then restored before the next:

1. Button persisted `defaults.enabled` instead of its normalized live value: retained reset coverage
   failed the serializable false/zero snapshot equality.
2. Icons persisted `Close` instead of the selected icon: actual-suite probe failed
   `expected 'Close' to deeply equal 'Settings'`.
3. Switch redraw read only theme instead of `debug.listen()`: actual-suite probe failed
   `expected +0 to deeply equal 1` on an enabled change.
4. Button theme spawned an unmanaged nested effect: actual-suite probe failed detached context
   property equality after retirement. This detected paint activity even without a redraw event.

After restoration, combined proof with the final retention edits passed **12 suites / 107 steps**:

```sh
cd code/sys.ui/ui-components
deno task test --quiet --trace-leaks --reporter=dot src/-test/-button-attachments.migration.test.tsx src/ui.react/ui/Button/-test src/ui.react/ui/Buttons.Switch/-test
```

### Retention and verification boundary

Button reset tests retain three behavioral contracts: serializable false/zero persistence, repeated
reset without signal replacement, and transient callback normalization/reset. Button view tests
retain four: legacy single-view hydration, keyboard view cycling with persistence, and
control-driven opacity/availability in each view. They now use isolated storage and disposable real
host contexts; attachment calls remain visible in the tests. Removed the two theme-duplicated
cosmetic catalogue cases (labels, tag ordering, divider paint/geometry, trailing icon dimensions),
style-only checks, exact variant-count requirements, and a redundant direct availability case; its
ARIA observation lives in the existing control journey. No new helper or permanent lifecycle matrix
earns retention. Switch's existing palette/interaction tests remain unchanged.

Removed the temporary probe with the wrapper-owned remove tool. Final retained revalidation passed
**11 suites / 104 steps**, with leak checks enabled:

```sh
cd code/sys.ui/ui-components
deno task test --quiet --trace-leaks src/ui.react/ui/Button/-test src/ui.react/ui/Buttons.Switch/-test
deno task check --quiet
```

Package check, formatting of all eight changed source/test files, lint of the six files without
baseline findings, and `git diff --check` passed. Full scoped lint reproduced exactly the three
baseline findings: Icons' React type-only import and JSX attribute braces, and Switch's JSX child
braces. No suppressions or lint-policy edits were introduced. The plan's canonical identity header
is preserved despite conflicting formatter output; do not report full-plan formatting green.

Removing the probe trades ongoing per-consumer lifecycle wiring checks for the executed evidence
above; owner tests still do not prove these consumers' wiring. No fresh browser campaign or
independent review is claimed. The consumer inventory records nine verified adoptions and 53
remaining candidates; the opening arc still owns landing truth. No Git mutation was performed;
plan/evidence remain separate workflow artifacts, unrelated dirty/untracked work was left untouched,
and the other 53 consumers require human selection before expansion.

### Button renderer tidy-up

At the human's request, Button now follows the current UI template's suite-local `Root()` boundary:
attachment configuration uses `render: () => <Root />`; signal projection and event forwarding live
in that component. The existing single/variants Root is imported as `ButtonRoot`, unchanged. No new
test or helper was added. The removed migration probe remains absent; its package-root location was
too broad for consumer-specific proof, even temporarily. Future such probes belong beside the
selected consumer tests.

After extraction, Button's reset/view tests passed **2 suites / 7 steps** with leak checks; package
check and exact-source formatting/lint passed. This is a structural refactor, not a new behavior
contract, so no red test was introduced. These retained tests exercise the debug/view contracts, not
the actual-suite renderer boundary; earlier lifecycle receipts predate this extraction. No new
browser run or blind review is claimed.

### Blind-review adjudication: non-vacuous availability proof

The human supplied an independent review against `7538076c8` with one P2 finding: live-DOM-derived
expected lengths let disabled/inactive disappearance pass as empty-array equality and vacuous
`.every()` checks. Accepted after source inspection. The reviewer reported no production-wiring
blocker; reviewer runtime/model identity was not independently established.

Button's view test now captures a positive button count after selecting the view and uses that
stable count for later opacity expectations, without fixing the example catalogue at five. Two
separate temporary faults in `Button/-spec/-ui.Root.tsx` were executed: returning null when enabled
is false failed both views at the `0.3` expectation; returning null when active is false failed both
views at the `1` expectation. Both faults were restored; that source file has no residual diff. No
new test/helper or lifecycle matrix was added.

After restoration, the scoped Button/Switch tests passed **11 suites / 104 steps** with leak checks.
Package check, exact-eight-file formatting, corrected-test lint, and diff checks passed. The three
previously recorded inherited lint findings remain outside this correction. This closes the P2 with
executed sensitivity proof; it is not a second blind review or a fresh browser/lifecycle campaign.

### Family-wide Root consistency

The human subsequently requested the template's suite-local `Root()` pattern for every suite in this
change set. Icons and Switch now match Button: subject configuration uses `render: () => <Root />`,
with projection/selection and event handlers inside the stable local component. Effects, sizing, and
theme arguments are unchanged. No hooks, tests, or helpers were added. Package check and
formatting/lint of all three suite files passed; retained Button reset/view and Switch theme/toggle
checks passed **4 suites / 14 steps** with leak checks. These checks do not execute the actual-suite
Root boundaries; no fresh lifecycle probe or blind review is claimed.

## Dist and Dist.Browser attachment proof

Bounded unit: `fix(ui-components): bind Dist and Dist.Browser specimen effects to attachments`.
Implementation baseline HEAD was `06258c98c`; the component worktree was clean. The intervening
crypto commit was unrelated and untouched. Scope is the two specimen/debug pairs and one local
sample-behavior test. Component/controller code, synthetic data, dependencies, owner APIs, and other
consumers are unchanged.

Both async factories retain initial in-memory sample normalization before resolving, without
starting automatic projection or a permanent effect. `shared(e)` owns two independent effects
through `Signal.listeners(e.life)`: sample synchronization first, field-wise persistence second. The
shared callback itself does not read reactive values. Factory-local last-driver snapshots survive
shared generation teardown: unchanged-driver reconnect preserves explicit data, while pending driver
changes reconcile on acquisition unless a later explicit selection has acknowledged them. Dist
retains both files-mode and debug-view drivers; Browser retains files-mode alone. Theme/debug/direct
data changes do not regenerate samples. The shared storage key, unrelated and Dist-only fields,
signal identity, reset, and existing no-op `updateDist` member remain.

Both suites use stable local Root components. Browser's existing selection/filter controller stays
inside React; no second hook or attachment-owned React state was introduced. Explicit sizes, grid,
numeric Light subject paint argument 1, toolbar, previews, and callbacks remain. Theme and tracked
redraw are attachment-owned; the duplicate imperative initial redraw path is removed.

### Temporary actual-suite proof and controls

`Dist/-test/-attachments.migration.test.tsx` contained four temporary steps: one real-suite journey
per specimen, shared-key field preservation, and mounted actual Browser Root interaction. Existing
fixtures supplied storage/controller mechanics only. Proof covered inert construction/projection,
async return and normalization, same-host replacement, two-host continuity and last-detach,
reset/load/disposal retirement, retained refs/data without rehydration, changed-driver reconnect,
detached sample/projection/redraw/paint inertness, and reset. The mounted probe used the imported
subject renderer with a React redraw wrapper, exercised pointer selection and the filter input, and
checked state/DOM identity through a debug redraw. It captured/restored the logger in `finally`.

Probe development corrected three observation assumptions, not production behavior: context size is
a normalized object rather than the setter tuple; numeric Light subject paint remains 1 in context;
and the imported suite retains its factory across runs, so the mounted journey seeds in-memory data.

Four independent controls failed as intended, each restored before the next:

1. Removed Browser's unchanged-driver guard: retained sample test failed because reconnect replaced
   explicit undefined with a sample.
2. Removed Browser's persistence effect: actual-suite probe failed `expected +0 to deeply equal 1`
   for a debug-change projection attempt.
3. Removed Dist's `e.life` binding from nested listeners: actual-suite probe failed explicit data
   identity after detached driver mutation, detecting escaped synchronization.
4. Omitted Dist's debug-view comparison: retained sample test failed because a view change left
   explicit undefined instead of regenerating the selected inventory.

Restored combined proof passed **3 suites / 9 steps** with leak checks:

```sh
cd code/sys.ui/ui-components
deno task test --quiet --trace-leaks src/ui.react/ui/Dist/-test
```

Owner attachment/admission/retirement revalidation separately passed **3 suites / 99 steps** from
`code/sys.ui/ui-dev`, using its configured test task and the three existing owner suites. Owner
proof is not consumer wiring proof; no exception-safety expansion is claimed.

### Retention and final boundary

Retain only `Dist/-test/-spec.samples.test.ts`: initially two behavioral cases protected explicit
empty/custom sample selections versus automatic driver replacement, including unchanged-driver
reconnect; three review-closure cases were subsequently added below. These initial retention
judgments were narrowed by the final assertion-level reduction recorded below; sensitivity did not
justify every retained assertion. No layout catalogue, controller fixture, or retirement matrix was
introduced. The existing three-step sample-observation test remains unchanged and earned: empty
display data is not an admissible artifact; nonempty synthetic observations supply no trust or
payload verification evidence. No helper or package-root test was added.

Package check, five-file formatting, both suite files' lint, retained-test lint, and diff checks
passed before temporary-probe removal. Baseline scoped lint reported 13 findings; migration makes
Dist's previously unused debug-view read meaningful, leaving 12 inherited findings: two React
imports, two diagnostics on Browser's unused sample-mode import, two `require-await`, and six JSX
brace findings. No suppressions, dummy awaits, or lint-policy changes were added.

Removed the broad probe with the wrapper-owned remove tool, then reran
`deno task test --quiet
--trace-leaks src/ui.react/ui/Dist/-test`: **2 suites / 5 steps** passed.
Package check, exact-five-file formatting, lint of both suites and the retained test, and diff
checks passed after removal. Source inspection confirmed the restored lifetime bindings and driver
guards; no exclusive helper remains. The inventory records 11 verified adoptions and 51 remaining
candidates; the opening arc alone records landing. Plan body/evidence formatting preserves the
canonical identity header exception.

No browser-paint campaign, signing change, or Git mutation is claimed. Retired probes are historical
consumer-wiring evidence, not permanent coverage; owner tests do not replace that integration proof.
Other dirty/untracked work and recovery artifacts remain outside scope.

### Blind-review P2 closure

Accepted the human-supplied blind report's one material finding: a detached driver change followed
by an explicit selection was replayed on reconnect, incorrectly replacing that later selection. The
report's model/runtime identity is not established here; its supplied passing checks are not claimed
as this thread's reproduction. Its recommendation to preserve the ownership structure was retained;
no generic coordinator, owner API change, or second review pass was introduced.

Independent reproduction factored the existing button assignments through factory-local `selectDist`
commands without initially changing their behavior. Three added retained cases failed: both
factories' mode-change journeys and Dist's separate view-change journey replaced explicit undefined
on reconnect (`expected { …(4) } to equal undefined`).

`selectDist` now records current drivers before assigning data; both sample buttons use it, and
sample synchronization reuses it after the existing guard. Reset acknowledges its final restored
state through the same command. With only selection bookkeeping implemented, both mode journeys
passed all selection checks but failed reset object identity on reconnect. Adding reset
acknowledgement closed those failures. Retention reassessment identified the evidence limit: this
proved equivalent data was reconstructed, not that reset lost data or harmed a user. The final
reduction removes those identity/default-sample assertions rather than treating sensitivity as proof
of a lasting requirement.

The retained cases cover detached mode change → later undefined/Hello World/custom selection →
reconnect, persisted selection and mode, detached storage inactivity, subsequent regeneration, and
reset. Dist separately covers view changes with undefined/Hello World selections and persisted
view/data. No new helper or probe file was added. Both original consumer cases and all three
sample-observation steps remain.

Review-closure command, before final retention reduction, from `code/sys.ui/ui-components`:
`deno task test --quiet --trace-leaks src/ui.react/ui/Dist/-test` — **2 suites / 8 steps**, leak
checks passed. Package check, five-file formatting, suite/retained-test lint, and diff checks
passed. Inherited debug-file lint is unchanged. This closure executes factory commands with real
hosts; button forwarding was inspected in source, not freshly mounted. The previous
actual-suite/Browser receipts remain historical; no fresh rendering or broad owner-test reproduction
is claimed.

### Final assertion-level reduction

Applied workbook rules 4 and 6 to `Dist/-test/-spec.samples.test.ts`, not merely its line count:

- **Remove:** broad theme/debug/unchanged-driver preservation journeys, exact reset sample and
  sample-object identity checks, equivalent payload variants, detached-storage snapshot checks, and
  incidental seeded/projected fields. These do not earn a permanent specimen-shape or generic
  lifecycle suite. Their earlier executed proof remains historical.
- **Narrow and keep:** three command-order regressions—files-mode changes in both factories and
  Dist's separate view driver. A later explicit clear must survive reconnect and remove persisted
  data; a subsequent driver change must still load the selected sample. The factory-specific driver
  acknowledgement is not covered by generic attachment tests. This protects the debug command
  contract; it does not claim a freshly demonstrated detached UI interaction.

Each seed contains only the relevant driver and existing stored data. The latter makes a missing
clear projection observable rather than letting an already-empty store pass. Regeneration uses the
sample builder as the expected result of the selected operation, not a frozen inventory, default
appearance, reference identity, or independently verified artifact. No new helper was introduced.

Temporarily substituted the old direct `dist` assignment for `selectDist` in the test only. All
three steps failed on reconnect (`expected { …(4) } to deeply equal undefined`); restored the
command calls before final verification. Factories and suites were untouched in this reduction.

Final `deno task test --quiet --trace-leaks src/ui.react/ui/Dist/-test` from
`code/sys.ui/ui-components`: **2 suites / 6 steps** passed, including the unchanged three-step
sample-observation suite. Package check, retained-test formatting/lint, and diff checks passed. This
is implementing-thread retention adjudication and scoped proof, not another blind review or fresh
owner/rendering campaign. No temporary probe or control remains.

## Chip and Cropmarks attachment proof

Scope: the `Chip/-spec/` and `Cropmarks/-spec/` pairs plus Chip's existing
`-test/-spec.controls.test.tsx`, under `code/sys.ui/ui-components/src/ui.react/ui/`. No component,
sample, owner, dependency, public API, or test-fixture changes. The arc records landing separately
from verified inventory adoption.

### Ownership and preservation

- Each factory exposes a factory-local `Spec.attachments` owner. Its shared callback projects the
  same preference fields only while a host is attached; it preserves unrelated stored fields.
  Signals, store refs, hydration, and reset remain factory-local across disconnect/reconnect.
- Each init attaches subject configuration and separate theme-only paint and tracked redraw effects.
  Chip's duplicate initial redraw is removed. Stable suite-local Roots preserve Chip's single/overflow
  branches and Cropmarks' percent sizing and subject-only rendering.
- Chip remains promise-returning and leaves subject size omitted, including on repeat init. Its
  initial traceline 0.03 stays after attachment setup, not in reactive redraw. Cropmarks remains
  synchronous with fill/grid and the existing inherited margin. Both retain numeric Light paint
  argument 1. Reset mutates retained signals; no command/resource lifetime is redesigned.

### Executed temporary proof and restored controls

The temporary actual-suite file `src/-test/-chip-cropmarks-attachments.migration.test.tsx` imported
both real suites through existing isolated-storage/host fixtures. It covered construction without
projection, repeat init with one host observer, two-host shared projection, independent retirement,
last-detach storage/redraw/paint silence, retained reconnect without stale-store hydration, signal
identity, debug reset, and load-to-successor retirement. It checked distinct theme/redraw dependencies,
Chip's omitted/inherited size and initial traceline, both Chip rendering branches, and Cropmarks'
percent sizing and subject-only output in the test DOM.

Two faults were introduced independently and restored:

1. Omitted Chip's `examples` projection. The existing control journey failed because serialized
   `examples` stayed false. After its final seed reduction to saved text only, repeated the same
   control: it failed with `expected { text: 'Saved sample token', …(3) } to have property 'examples'`.
2. Moved Cropmarks redraw outside the attachment into an unmanaged `Signal.effect`. The actual-suite
   probe failed on repeat init: `one host observer after repeat init: expected 2 to deeply equal 1`.

After restoring both source changes, temporary plus consumer tests passed **5 suites / 12 steps**
with `--trace-leaks`. Removed the temporary file using the wrapper remove tool; it introduced no
exclusive helper or permanent lifecycle coverage. These are recorded migration observations, not
ongoing per-consumer ownership protection or human-browser acceptance.

### Correctness and permanent-test retention review

Implementing-thread review examined the four source changes and every assertion in the affected
Chip control test separately. Source projection fields and setup contracts are preserved; the
retirement/reconnect checks above exercised the real wiring. This is not an independent blind review.

- **Narrow / keep — existing Chip paired presets.** A live debug UI selects paired
  examples/truncate values, persists them without erasing saved text, and reports selection from
  current knobs rather than the last preset. Deletion would lose consumer-specific command/selection
  protection not supplied by generic attachment tests. Keep concrete command outcomes and
  contradictory-knob cases; labels locate controls, not a sample catalogue.
- **Remove — existing Chip legacy/default and reset catalogues.** Exact width/default/reset
  preference maps and repeated default-selection checks couple tests to incidental configuration.
  The separate text/mono hydration case adds generic field checks; the retained journey already
  exercises saved-text hydration. Its seed contains only saved text, with new overflow fields
  absent; there is no imported default oracle or full schema seed.
- **Remove after proof — temporary lifecycle/configuration probe.** Mechanism coverage remains at
  the attachment/admission/retirement owners. No new permanent specimen matrix, shape mirror,
  reset-reference assertion, or helper is retained.

The final assertion/residue pass checked the actual failure meaning, minimal seed, reset/default
removal, absence of new permanent tests/helpers, and restored controls. The retained test still
protects paired commands, contradictory current state, persistence, and saved text, not exact
appearance, layout, examples content, or default values. Existing Chip SSR/truncation and Cropmarks
component tests were unchanged and rerun; their broader pre-existing assertions were not rewritten
as part of this affected-test reduction.

### Final retained-tree verification

From `code/sys.ui/ui-components`, after temporary-probe removal:

```sh
deno task test --quiet --trace-leaks src/ui.react/ui/Chip/-test src/ui.react/ui/Cropmarks/-test
deno task check --quiet
```

- Consumer tests: **4 suites / 10 steps** passed; unchanged baseline was **4 / 12** before removing
  two catalogue/redundant hydration steps.
- Owner revalidation from `code/sys.ui/ui-dev`: `deno task test --quiet --trace-leaks` for
  `src/ui.react.devharness/u/m.Spec/-u.attachments.test.ts`,
  `src/ui.react.devharness/u/m.Bus/-Bus.specimen-admission.test.ts`, and
  `src/ui.react.devharness/u/m.Bus/-Bus.specimen-retirement.test.ts`: **3 suites / 99 steps** passed.
- Package check and exact five-source/test-file formatting check passed. Scoped lint reports four
  inherited findings: Chip factory `require-await`, Cropmarks Debug type-only React import, and two
  Cropmarks JSX-brace findings. Baseline had five; moving the Cropmarks renderer removed its unused
  callback argument. No suppressions, dummy awaits, or lint-policy changes were added.
- Diff checks passed. Plan identity header is preserved; no whole-plan formatter compliance is
  claimed. No staging or commit was performed.

### Blind-review disposition

The human supplied an independent review of the five-file worktree delta against
`a1b2f46282ad0c0d2a2150b58808a2f34c92ec2a`, without reading this evidence narrative. It reported
behavioral correctness pass and retention of the narrowed Chip control journey, with no material
findings. The supplied report independently ran consumer tests (**4 suites / 10 steps**) and package
check with `--cached-only --frozen`, five-file formatting, scoped lint, and targeted diff checks.
It reported the same four inherited lint findings. These are reviewer-reported executions, not
additional implementing-thread runs.

Accepted without source corrections. Reopened the retained test for a final assertion/residue pass:
paired command persistence, saved-text preservation, independent knobs, and current-value selection
remain consumer-owned behavior; the minimal seed and assertions do not restore a default catalogue.
The review correctly identifies a tradeoff: removal loses ongoing detection of broken reset wiring,
legacy overflow fallbacks, undefined-truncation selection, and width persistence. Generic owner tests
do not replace these consumer paths. Their unchanged source and migration-time evidence support the
bounded reduction, not a claim of equivalent permanent coverage.

Current target diff remains five files; targeted diff check passed. No additional tests, helpers,
source changes, or broad review round follows from this disposition. The review did not execute
browser paint/layout journeys, fault injections, or new actual-suite lifecycle probes; its lifecycle
conclusions are source-derived. Landing remains recorded only by the opening arc.

## ErrorBoundary, FadeElement, and Http.Origin attachment proof

Scope: six specimen/debug files under `code/sys.ui/ui-components/src/ui.react/ui/`, compared with
source at `f403db8e6`. No component, sample, owner, retained-test, fixture, dependency, or public API
changes. The opening arc remains the landing ledger.

### Ownership and preserved behavior

- ErrorBoundary and Http.Origin use factory-local shared attachments for their unchanged preference
  projections. Signals and store refs survive disconnect; reconnect does not hydrate again.
  ErrorBoundary stays synchronous; Http.Origin stays promise-returning.
- FadeElement exposes an ephemeral attachment owner, retaining its explicit signal reads and
  synchronous setup. No persistence, reset, or shared callback was invented.
- All three configure stable suite-local Roots through `render: () => <Root />`, with theme-only paint
  separated from tracked redraw. ErrorBoundary preserves fill/grid margin 150 and error/reset
  callbacks. FadeElement preserves conditional `[390, 200]` versus explicit `[null, null]` sizing and
  its children/duration props. Http.Origin preserves reactive width and distinct controlled and
  uncontrolled child branches. Initial duplicate redraw/update paths were removed.
- Http.Origin's factory controller and its effects remain independently owned. Detach neither disposes
  nor recreates it; React's controlled-view controller still follows its own mounted lifetime. Sample,
  verification, reset, storage fields, and direct commands are unchanged. The existing multiline
  sample-selection callback was converted to a block without changing its operation.

### Temporary proof, controls, and limits

Created then removed `src/-test/-boundary-fade-origin-attachments.migration.test.tsx`, using real suites
and existing public host/storage fixtures. Three journeys covered:

- ErrorBoundary: inert automatic projection before attachment, shared two-host projection, repeat
  init, host independence, unrelated-knob paint isolation, reset/last detach, retained reconnect,
  stale-store avoidance, and load-to-successor retirement. Mounted its actual subject; exercised
  render-throw and reset callbacks and retained error state across a redraw.
- FadeElement: repeat init, both host sizes, custom-paint preservation, child/transition continuity,
  detached size/redraw/paint silence, retained reconnect, and disposal retirement. No storage was
  installed for this ephemeral specimen.
- Http.Origin: shared projection across repeat init, reactive width, mounted controlled/uncontrolled
  branches and verification-action visibility, detached host/projection silence while controller
  revision still advances, retained controller/signal identity on reconnect, field preservation,
  reset, and disposal of host consumers without disposal of the independent controller.

Three independent negative controls failed, then were restored:

1. Omit Http.Origin width projection: stored width remained 350 instead of 420.
2. Escape FadeElement's redraw/size callback into an unmanaged effect: repeat init produced two
   redraws instead of one.
3. Make ErrorBoundary theme paint track all knobs: changing debug overwrote custom host paint
   (`expected 'rgba(41, 48, 66, 0.02)' to deeply equal 'tomato'`).

Probe corrections were setup-only: count deliberate storage reseeding before taking the detached
baseline; settle the existing asynchronous spinner import with async React flushing and a warmed
loader before DOM teardown. No spinner/controller cleanup redesign was folded into this migration.
The subject refresh helper cloned the real renderer element under React state; it was not a full
mounted harness/browser journey. Host redraw was observed separately through the real controller.
Verification commands ran in existing Http.Origin tests; the temporary subject probe checked only
verification-action visibility, not a remote request through the specimen UI.

After restoring controls, combined temporary and consumer tests passed **4 suites / 22 steps** with
`--trace-leaks`. Removed the probe and its exclusive local refresh/button helpers using wrapper
remove. No permanent test or shared fixture was added.

### Retention/residue review and final verification

Implementing-thread correctness and assertion-retention review found no additional production
correction. **Remove** the temporary lifecycle/configuration/interaction journeys after proof:
mechanism coverage belongs at its existing owners, and this migration revealed no distinct behavior
regression earning a new permanent specimen test. Loss of ongoing per-consumer wiring detection is
an explicit tradeoff, not a claim that generic owner tests prove consumer wiring.

Existing Http.Origin tests and their assertions remain unchanged: Data traversal, first-render
controlled signal behavior, and verification observation/abort/error semantics stay at their existing
owners. This unit does not use those samples as a new default oracle or add identity/reset catalogues.
The final residue pass confirmed six source deltas only, restored controls, and no retained probes,
new tests, fixture changes, or new helper abstractions. This was the implementing-thread checkpoint;
the later supplied independent review is distinguished below.

After probe removal, from `code/sys.ui/ui-components`:

```sh
deno task test --quiet --trace-leaks src/ui.react/ui/Http.Origin/-test
deno task check --quiet
```

- Retained consumer tests: **3 suites / 19 steps** passed with leak checks.
- Owner revalidation from `code/sys.ui/ui-dev`: `deno task test --quiet --trace-leaks` for
  `src/ui.react.devharness/u/m.Spec/-u.attachments.test.ts`,
  `src/ui.react.devharness/u/m.Bus/-Bus.specimen-admission.test.ts`, and
  `src/ui.react.devharness/u/m.Bus/-Bus.specimen-retirement.test.ts`: **3 suites / 99 steps** passed.
- Package check, exact six-file formatting, and diff checks passed. Scoped lint retains the same
  **11 inherited findings** as baseline: three React type-import findings, six JSX-brace findings,
  FadeElement children-prop syntax, and Http.Origin `require-await`. No suppression, dummy await, or
  lint-policy change was introduced.
- No browser paint/layout acceptance, staging, or commit was performed. Plan/evidence remain separate
  workflow artifacts; unrelated work was preserved.

### Supplied independent review of ErrorBoundary/FadeElement/Http.Origin

The human supplied a blind source review against `f403db8e696b3316d61b72bab19fef605d19422b`:
no material findings, leave the six-file implementation unchanged. It reported independent frozen,
cached-only consumer **3 suites / 19 steps**, owner **3 suites / 99 steps**, package check, formatting,
and diff checks, with the same 11 inherited lint findings. These are reviewer-reported runs, not new
implementing-thread execution. Its actual-renderer conclusions were source-derived; no new probes,
fault injection, or browser validation was claimed. Accepted without source corrections. Suggested
narrowing of existing HTTP sample-coupled tests remains nonblocking follow-up, not new scope.

## Icon.Swatches, IFrame, and Image.Svg attachment proof

Scope against `2ff45c39a`: six specimen/debug files plus removal of the empty Image.Svg test case.
Icon's pair was reopened and retained unchanged: its legacy renderer/stub has no automatic signal
factory consumers to migrate. This is a no-change disposition, not proof that its legacy UI works.
No component, sample, SVG hook, public API, dependency, or shared fixture changes.

### Ownership and compatibility

- Icon.Swatches retains synchronous construction, storage key/hydration, signals/store reference,
  field-wise projection, selection/size callbacks, and factory-time icon walk. Reset still resets
  signals and rebuilds icons. Only its automatic projection moves to the shared generation.
- IFrame and Image.Svg use ephemeral owners without persistence, shared callbacks, or reset APIs.
  IFrame's optional factory initialization callback still receives the returned API. Its module-level
  location access and existing renderer prop omissions remain unchanged.
- Stable suite-local Roots retain React component identity. All init work uses one attachment with
  separate theme-only paint and tracked redraw. Swatches retains fill/grid and subject-Light 1.
  IFrame retains fill/grid, transparent subject, source/allow/ready/load forwarding, and a separate
  image effect reading only showBackground. Transparent subject setup is a dependency-free initial
  effect, since the subject declaration does not support backgroundColor. No owner API was widened.
- SVG numeric/fill sizing stays reactive, subject-Light stays 1, and Sample's import/drawing work
  remains React-owned. Attachment retirement does not claim cancellation of that independent work.

### Temporary actual-suite evidence

`src/-test/-swatches-frame-attachments.migration.test.tsx` exercised real Swatches and IFrame suites
through existing host/storage fixtures. Swatches covered inert projection, repeated init, two hosts,
shared projection, custom-paint isolation, real swatch pointer selection and persistence, reset/icon
rebuild, partial/last retirement, detached storage silence, stale-store avoidance, retained reconnect,
and successful load-to-successor retirement. IFrame covered repeated init, image dependency isolation,
local srcDoc rendering and existing prop omissions, partial/last retirement, detached image/paint/size
silence, retained signal references, reconnect and empty source. No external frame or image was fetched.

Before implementation, the Swatches journey failed on factory projection count 1 versus 0, and the
IFrame journey failed on two redraws versus one after repeat init. Probe setup first needed explicit,
restored global location before importing IFrame; DomMock does not provide that global here.

SVG's real suite imports .svg assets, which plain Deno tests cannot execute. An ephemeral Vite fixture
under `code/sys.ui/ui-components/.tmp/svg-attachments.migration/` mounted the real Harness.UI and suite
in Chrome through the driver-vite configured test surface. Its runner was
`code/sys.driver/driver-vite/.tmp/-svg-attachments.migration.test.ts`. It exercised initial dynamic SVG
loading, mounted width/image/import-style controls through the real harness redraw path, static and
dynamic asset branches, retained mounted SVG across repeat init, numeric/fill sizing, theme separation,
reset retirement, detached silence, retained reconnect, and final retirement. The final receipt was
**18 assertions**, **1 suite / 1 step**, Browser.load ok with no retained browser errors.

Three controls were independently introduced, failed, then restored:

1. Omit Swatches selection projection: the real pointer selection no longer persisted (`expected …
   to have property 'selected'`).
2. Escape IFrame image work into an unmanaged effect: detached host paint snapshot changed.
3. Escape SVG size/redraw work into an unmanaged effect: the browser failed the one-observer-after-
   repeat-init assertion.

After restoration, Deno temporary + retained tests passed **3 suites / 17 steps**, and the browser
proof passed **1 suite / 1 step** again. Commands:

```sh
# code/sys.ui/ui-components
deno task test --frozen --cached-only --quiet --trace-leaks src/-test/-swatches-frame-attachments.migration.test.tsx src/ui.react/ui/Image.Svg/-.test.ts src/-test/-exports.leaf.test.ts
# code/sys.driver/driver-vite
deno task test:run --trace-leaks .tmp/-svg-attachments.migration.test.ts
```

Probe-only corrections: add a missing-receipt deadline after an initial silent-startup timeout;
import helpers through the existing common barrel; follow the actual width cycle through undefined
before 80; count raw bus attempts rather than the animation-frame-scheduled redraw observable. None
required production changes. Chrome stderr included allocator/display-link diagnostics, while the
successful Browser.load result retained no browser errors. No general visual/pixel acceptance or
cross-browser coverage is claimed; IFrame/Swatches used DOM-mock subject mounts, not mounted browsers.

### Retention and final retained-tree checks

- **Remove** all temporary lifecycle/configuration/interaction journeys, local location setup, browser
  entry/config, and runner after proof. The migration found no new behavior defect requiring an
  exception to the no-new-permanent-specimen-tests default. Fault sensitivity alone does not earn
  retention; recorded proof trades away ongoing per-consumer wiring detection.
- **Remove** Image.Svg's existing assertion-free `import: Sample` test. It executed no import and
  protected no behavior; a passing empty step falsely implied asset coverage. Do not retain a new
  sample/default/asset catalogue as its replacement.
- **Keep** its existing Svg.Element identity assertion: it directly protects the public adapter alias,
  independent of sample/default changes. Existing package-leaf/compatibility tests remain unchanged.
  Owner attachment/admission/retirement families remain at the owner, not copied to consumers.

Removed all probe files and their exclusive directory with wrapper remove. Final residue review
confirmed only seven target source/test deltas, restored controls, and no new retained tests, fixtures,
helpers, browser entrypoints, or driver-vite source changes. This was the implementing-thread
checkpoint; the later supplied independent review and adjudication are recorded below.

After removal, from `code/sys.ui/ui-components`:

```sh
deno task test --frozen --cached-only --quiet --trace-leaks src/ui.react/ui/Image.Svg/-.test.ts src/-test/-exports.leaf.test.ts
deno task check --frozen --cached-only
```

Retained tests passed **2 suites / 15 steps**. Owner attachment/admission/retirement revalidation from
`code/sys.ui/ui-dev` passed **3 suites / 99 steps** with frozen, cached-only leak checks. Seven-file
formatting and diff checks passed. Scoped lint has **5 inherited findings**, down from 7 in the
six-file baseline because the two unused renderer arguments were removed: three React type imports,
SVG boolean JSX syntax, and Swatches JSX braces remain. No suppressions or policy changes.
Plan inventory records **19 adopted + 1 reviewed no-change / 42 remaining** independently of landing.
Nothing staged or committed; plan/evidence are separate workflow artifacts and unrelated work remains.

### Supplied independent review and adjudication

The human supplied a fresh blind seven-file review against
`2ff45c39aacfc846d3975b228cd1e22352d72b3b`, excluding this evidence narrative. Verdict: can land,
no material correctness or retention findings. The reviewer reported consumer **2 suites / 15 steps**
and owner **3 suites / 99 steps**, both package checks, exact-file formatting and diff checks passing;
scoped lint reported the same five inherited findings. These are reviewer-reported executions, not
new implementing-thread runs. Consumer lifecycle, renderer identity, setup ordering and asset ownership
conclusions were source-derived; no independent mounted-consumer journey, asset-aware browser proof,
or fault injection was executed.

Adjudication: **accept unchanged**. Reopened the current seven-file diff and reconciled HEAD to the
review baseline; the implementation matches the reviewed scope, with no additional attributable
source/tests or probes. Theme/redraw separation, field-wise shared projection, synchronous ephemeral
owners, stable Roots and independent React SVG work are consistent with the intended ownership
boundary. Accept Icon's no-change disposition without claiming its legacy renderer works.

Retention: accept **keep** for the SVG API alias assertion, package leaf exports and the owner
attachment/admission/retirement families; accept **remove** for the assertion-free sample-import case.
Existing fixtures/barrels remain used and unchanged. No corrections, new tests or further cleanup
are required. Generic owner tests still do not establish individual consumer wiring. The earlier
implementing-thread temporary actual-suite/browser proof remains distinct from this independent
source/check replication; removal deliberately gives up continuous per-consumer lifecycle detection.

No material findings remain to accept/reject/defer. The unexecuted browser experiment in the report
is an evidence limit, not a correction request: the implementing-thread proof already exercised the
real asset-aware suite. No new named unresolved risk warrants another broad review or rebuilding
removed probes. Final adjudication changed only workflow records, not the seven-file source delta;
no source rerun was needed. Target-bounded diff checks passed, the index remained empty, unrelated
work was preserved, and the opening arc remains the sole landing ledger.

## KeyValue family and Layout.CenterColumn attachment proof

Baseline `402264ab70d8a4ad5e8a19a16b69aef138ceb4c1`; six specimen/debug files only. The three
factories retain their sync/async signatures, hydration, signal references, explicit commands, and
field-wise projection. KeyValue preserves both nested layout records, unrelated fields, transient
items/cursor model, existing Root, explicit size clear followed by width 320, and initial traceline
0.03. Switches preserves merged saved toggle values, its existing keyboard/reorder Root, and width
360. Both keep React-owned interaction work. CenterColumn keeps an explicit initial build and
`update`/`reset`; the shared automatic column effect observes only theme/alignment and catches up
on reconnect without reconstructing unchanged columns. Preference projection is independent. Host
theme/traceline stays separate from broad redraw. No component, sample, owner or public API changes.

### Temporary proof and controls

`src/-test/-key-value-center-attachments.migration.test.tsx` loaded the real suites using the existing
host/storage fixtures and counted projection/redraw attempts before deduplication. All three used two
hosts and repeat init, checked stable renderer types, retired hosts, and retained reconnect. The
KeyValue case exercised nested preference preservation, non-theme paint isolation, mounted
Option+Enter insertion without a preference write, partial reset, disposal and successful replacement.
The Switches case toggled a mounted row through Space and verified persistence, detach silence and
reconnect. CenterColumn checked factory-time columns, gap/paint isolation, theme-derived traceline,
mounted right-column alignment, last detach, catch-up versus unchanged reconnect, and explicit
update/reset while detached. The mounted subjects used DomMock and the real registered renderers,
not a mounted browser Harness or visual layout comparison.

Three controls failed separately, then were restored:

1. Omit KeyValue's `layoutTable.keyMax` projection: one expected storage attempt was absent
   (`[1, 3, 2]` versus `[2, 3, 2]`); both hosts still redrew.
2. Escape Switches' redraw effect from attachment ownership: repeated init left two observers on the
   first host (`[2, 6, 3]` versus `[2, 5, 3]`) when the mounted switch toggled.
3. Escape CenterColumn's automatic column effect: a detached alignment change replaced the retained
   element, failing `detached driver does not regenerate columns`.

After restoration, the temporary suite passed **1 suite / 3 steps**:

```sh
# code/sys.ui/ui-components
deno task test --frozen --cached-only --quiet --trace-leaks src/-test/-key-value-center-attachments.migration.test.tsx
```

### Retention and final checks

Removed the temporary file and its test-local setup. Keeping it would protect individual wiring but
would also retain the migration matrix and snapshot/sample dependencies; generic owner tests do not
replace that consumer wiring detection. No new permanent tests, fixtures, or production helpers.
The existing KeyValue host-insertion test protects a reachable keyboard command that generic
insertion does not establish. Switches cursor/label tests protect routing, targets, provenance and
activation, independent of the specimen's saved values. Package exports and attachment owner tests
protect their own contracts. Existing action-sample cases mix useful enabled/disabled behavior with
example names, order and layout assertions; exact sample text/count/gap are harmless-change coupling,
not lifecycle coverage. Their narrowing belongs with the owning tests, which this migration did not
need to change. No new sample/identity or defaults catalogue was retained.

On the retained tree, KeyValue/Switches and leaf exports passed **25 suites / 219 steps**. The owner
attachment/admission/retirement run passed **3 suites / 99 steps**; it preceded probe removal and no
owner file changed. Frozen/cached-only package check, exact-six-file formatting, and diff checks
passed. Scoped lint reports **11 inherited diagnostics** (baseline 13), including the intentional
preservation of the promise-returning Switches factory. No lint suppression or signing/config change.
The implementing-thread checkpoint contained only the six specimen files and no temporary residue.
The supplied independent review is recorded separately below.

```sh
# code/sys.ui/ui-components
deno task test --frozen --cached-only --quiet --trace-leaks --reporter=dot src/ui.react/ui/KeyValue/-test src/ui.react/ui/KeyValue.Switches/-test src/-test/-exports.leaf.test.ts
deno task check --frozen --cached-only --quiet
# code/sys.ui/ui-dev
deno task test --frozen --cached-only --quiet --trace-leaks ./src/ui.react.devharness/u/m.Spec/-u.attachments.test.ts ./src/ui.react.devharness/u/m.Bus/-Bus.specimen-admission.test.ts ./src/ui.react.devharness/u/m.Bus/-Bus.specimen-retirement.test.ts
```

### KeyValue family and CenterColumn review adjudication

Fresh blind review against `402264ab70d8a4ad5e8a19a16b69aef138ceb4c1`: the six-file migration can
land unchanged. The reviewer independently reported consumer/export **25 suites / 219 steps**, owner
**3 suites / 99 steps**, package check, formatting and diff checks passing. Lint did not pass; the 11
remaining findings were attributed to baseline source, not independently rerun on a baseline
checkout. Rechecked HEAD, target diff and path state in adjudication; no source fix or residue.

Accept the source-derived correctness finding. CenterColumn compares theme/align to the last actual
column build, not the first attachment or last detach. Explicit `update`/`reset` can build while
detached, and reconnect catches up only when the inputs differ from that build. The independent pass
traced this and Switches' callback-to-storage path; it did not execute those registered-specimen
journeys. The implementing-thread DOM-mock probes exercised those paths (not a mounted browser
Harness). No new correctness finding or named risk warrants recreating the probes or another review.

The retained test suites are **not** down to earned signal. The findings concern unchanged tests;
defer the narrow/remove recommendations to a separately authorized unit in the owning test files,
not as conditions on this migration. No arc change.

| Owning test (relative to `src/ui.react/ui/`) | Deferred disposition |
| --- | --- |
| `KeyValue/-test/-ui.spec-action-buttons.test.tsx` | Remove example-shape cases: changing the demo gap from 8px to 6px breaks both layout cases without breaking controls. Existing component tests cover activation, disabled behavior, and cursor noninterference. At most keep one real selector click that changes both the selection and source rows; no style or sample catalogue. |
| `KeyValue/-test/-.test.tsx` | Replace the fixed sample list and redundant ID sweep with the dedicated reorder demo's usable model. Require enough eligible siblings to reorder: `toReorderModel([])` is valid but would prove nothing about the demo. |
| `KeyValue/-test/-ui.spec-hr-insertion.test.tsx` | Keep the real Root/Option+Enter journey, insertion position and adjacency guards. Assert an inserted HR rather than private ID spelling `inserted:hr:1`. |
| `KeyValue.Switches/-test/-ui.cursor-space.test.tsx` | Keep targeting, command and provenance checks. Narrow the disabled-row case to what it targets; its handlerless `bravo` is not exercised. |
| `KeyValue.Switches/-test/-ui.label.test.tsx` | Keep accessible linkage, collision isolation and activation. Drop the ID substring assertion; opaque unique IDs are equivalent when links resolve. |

Follow-up proof should show that harmless example/ID/spacing changes no longer fail, while e.g. a
broken selector, adjacent HR insertion, invalid reorder demo, or mislinked label still does. Keep
component interaction, exports and owner test families at their current owners. Removing the
migration probes deliberately loses continuous detection of omitted consumer attachment, lost
preference projection, and incorrect column catch-up. Owner tests do not replace this protection;
recorded migration proof does not warrant a permanent matrix.

## RectGrid, SplitPane, Tabs, and TreeHost attachment proof

Baseline `db1c56e3f9b6645734026511b39e5445a9414a24`; eight specimen/debug files only. All four keep
field-wise preference projection and separate attached theme/redraw. RectGrid preserves its existing
renderer props (including not forwarding `minColumnWidth`), selection, and inherited fill margin.
SplitPane keeps its React-owned controlled/uncontrolled ratio handling, and Tabs retains async
factory setup and controlled selection. Both keep fill margin 100. TreeHost retains the async suite
with a synchronous factory, fill margin 80, and no subject paint argument. The shared path diagnostic
reads only path and tree, independently of the shared preference projection; neither tree nor nested
slots are persisted. No component, registry, fixture, or owner changes.

### Temporary proof and restored controls

`src/-test/-layout-attachments.migration.test.tsx` used the four registered suites, real bus
controllers, isolated storage, and mounted registered subjects in DomMock. It counted attempts
before storage deduplication. RectGrid exercised pointer selection, repeat init, two hosts, non-theme
paint isolation, partial and last retirement, and retained selection on reconnect. SplitPane nudged
the mounted separator with ArrowRight, observed the changed accessible value and stored ratios, then
exercised reset and reconnect. Tabs selected a mounted tab via pointer events, checked the selected
body and persistence, then retired it through successful replacement. TreeHost verified no eager
projection or diagnostic, one shared observer for two hosts, nested slot content/redraw without a
log or storage write, path/tree observation, last-detach silence, and reconnect with retained slot
and path. TreeHost used the JS animation path in DomMock to avoid emulated WAAPI cancellation. This
is not mounted browser Harness, browser gesture/drag, animation, or visual-layout acceptance.

Three bounded controls were applied together to distinct specimens and failed at their respective
checks; SplitPane stayed green:

1. Omit RectGrid's `activeIndex` projection: mounted selection reaches the signal but stored index
   remains `0` instead of `1`.
2. Escape Tabs' redraw lifetime: the repeated-init pointer journey observes `4` redraws instead of
   `3` after selection.
3. Escape TreeHost's path effect from the shared listener collection: the last-detach check reports
   `[2, 5, 4, 4]` instead of `[2, 3, 4, 4]`; the two stale calls are logs, not writes or redraws.

After restoring all controls and awaiting DomMock teardown, two consecutive runs passed
**1 suite / 4 steps** with `--trace-leaks`. Removed the temporary probe and its local mounting and
animation setup. The probe would catch consumer-specific wiring regressions the owner suites cannot,
but its sample and lifecycle assertions do not warrant a permanent matrix.

### Retention and final checks

No permanent tests changed. Tabs' direct component test protects inert selected tabs and canceled
pointer interaction; the repeated/seeded event loops in `Layout.Tabs/-test/-.test.tsx` could be
narrowed to a few representative transitions in a separate test-only unit. TreeHost's parts and
spinner helper tests protect resolution and slot targeting. The mounted `PropSpinner` test protects
the debug panel's unmatched-to-selected pressed state, which helper tests do not; an extra valid
preset can break its fixed count without breaking that behavior, so the count (and indexing the
first button) is a separate narrowing candidate. Leaf/owner tests stay at their respective owners.

On the retained tree, Tabs/TreeHost and leaf exports passed **4 suites / 30 steps**. The attachment
owner run passed **3 suites / 99 steps** before probe removal; no owner source changed. Package
check, exact-eight-file formatting, and diff checks passed. Scoped lint still reports the same **11
inherited findings** observed before edits (type-only React imports, JSX literals, and two
`require-await` findings). No probe residue or staged paths at the implementation checkpoint.

```sh
# code/sys.ui/ui-components (temporary probe, now removed)
deno task test --frozen --cached-only --quiet --trace-leaks src/-test/-layout-attachments.migration.test.tsx
# code/sys.ui/ui-components (retained)
deno task test --frozen --cached-only --quiet --trace-leaks src/ui.react/ui/Layout.Tabs/-test src/ui.react/ui/Layout.TreeHost/-test src/-test/-exports.leaf.test.ts
deno task check --frozen --cached-only --quiet
# code/sys.ui/ui-dev
deno task test --frozen --cached-only --quiet --trace-leaks --reporter=dot src/ui.react.devharness/u/m.Spec/-u.attachments.test.ts src/ui.react.devharness/u/m.Bus/-Bus.specimen-admission.test.ts src/ui.react.devharness/u/m.Bus/-Bus.specimen-retirement.test.ts
```

### Layout quartet review adjudication

Accept the supplied blind review: the final eight-file delta can land unchanged. RectGrid's local
`makeItem` preserves the baseline item sequence (including one item for `Array(undefined)`), reads
selection from the render snapshot, and writes the live index on pointer down. That last refactor
postdates the registered-suite probe. The reviewer traced all four registered paths, executed the
mounted Tabs component and `PropSpinner` tests, but did not execute a registered suite or browser
journey. Do not attribute the earlier mounted RectGrid proof to the final renderer.

The reviewer independently reported **4 suites / 30 steps** at consumer/export level and **3 / 99**
at the attachment owners, passing package, format and diff checks, and 11 lint findings attributable
to baseline source. Adjudication rechecked HEAD and worktree scope: baseline unchanged, eight
unstaged source files, no test/fixture changes. No new evidence warrants another review pass.

Test-only follow-ups, not landing requirements: keep Tabs' selected/cancelled/valid pointer journey;
reconsider the stress loops and literal cursor spelling. Keep TreeHost's slot-target and resolver
behavior; the extra ordinary same-slot example and internal identity checks deserve separate scrutiny.
Keep `PropSpinner`'s unmatched → chosen → externally unmatched transitions; locate the control by
meaning rather than count or position, and verify the component's own subscription suffices without
the test wrapper. A useful cleanup should tolerate adding or reordering presets but still catch a
stale pressed state. Keep the public exports, used fixture and harness-owner coverage at their owners.
No test cleanup or new permanent consumer matrix was included.

## AudioWaveform and Media.Config attachment proof

Baseline `59fae6f31`; scope is the eight `-SPEC.tsx` / `-SPEC.Debug.tsx` files in
`Media.AudioWaveform/-spec/` and `Media.Config/-spec.{filters,slider,zoom}/`. No production media
hook, component, fixture, export, or permanent test changes. All four install host paint and redraw
separately through one attachment per init, with a stable Root. Waveform alone shares automatic
preference projection; its stream and explicit reset remain separate. Filters/Zoom retain the direct
React-owned `onChanged` writes; the standalone Slider adds no storage.

- The pre-change registered-suite probe passed **1 suite / 4 steps**. While mounted, Filters and
  Zoom updated their signals immediately and saved only the latest event on timer expiry. Changing
  the debounce interval flushed a pending event once. Reset with the React list still mounted did
  not flush; unmount then flushed once with the queued payload, not the cleared live signal. The
  Slider gesture added no storage. Waveform reproduced eager projection before any attach and a
  stale redraw and write after reset; the stream was forwarded and not persisted.
- The migration probe passed **1 / 4**, including after restoration. It used registered subjects,
  real bus/controller contexts and isolated storage, DomMock pointer gestures (bound document
  listener methods), and explicit React refresh from the registered renderer. It repeated the
  debounce journeys and checked re-init, retirement and reconnect. Slider still updated its mounted
  value without persistence; a non-theme update did not overwrite host paint. A mounted waveform
  subject with a fake trackless stream and minimal `AudioContext` stub kept its canvas and rendered
  the stream ID; two hosts shared projection, then last detach stopped it and reconnect projected
  retained preferences. This is not a full browser harness redraw test, live-device or analyser
  cleanup proof, or computed-paint validation; the debug video acquisition path was left unchanged.
- Three restored controls proved sensitivity: Filters saving the live signal instead of the queued
  payload wrote `undefined` on unmount; escaping Slider redraw from attachments produced four
  rather than two redraws after repeat init and a gesture; omitting Waveform's `debug` projection
  left stored `true` instead of `false` after reconnect.
- Both temporary probes were removed. Exact redraw counts, renderer identity, and fixture-specific
  gesture values are migration evidence, not durable contracts. Keep the existing Media.Config
  helper and export tests for package behavior/API and the owner tests for lifecycle mechanics.
  These do not independently cover per-specimen wiring or debounce cleanup. Losing a pending edit
  is consequential, but this ownership migration does not change the debounce implementation or
  add a permanent specimen matrix. No test-only follow-up was made.

Post-removal: Media.Config helpers and leaf exports **2 suites / 34 steps**; attachment, admission,
and retirement owners **3 / 99**. Package check, scoped formatting, and diff checks passed. Scoped
lint reported **11 findings** on unchanged baseline lines (three type-only React imports and eight
JSX literal-brace findings). No staging or commit.

### AudioWaveform and Media.Config review adjudication

Accept the eight-file migration unchanged. The independent review traced the registered specimens,
attachment ownership, and the distinction between reset and React debounce cleanup. It reproduced
package, format, and diff checks, reported the same 11 inherited lint findings, and passed
**3 suites / 44 steps** for Media.Config, Media API/AspectRatio, and leaf exports, plus **3 / 99** at
the attachment/admission/retirement owners. It did not independently mount the specimens or test
browser paint or media devices. The mounted observations above are implementation evidence only.

Keep the retained tests and fixture unchanged in this unit. Confirmed a separate test-only follow-up:
`Media.Config/-.test.ts` supplies `contrast`, `grayscale`, and `blur` in the same order as `D.config`,
so its serializer test does not distinguish canonical order from input insertion order. In a separate
unit, scramble only that input, keep the expected canonical string, and verify the test fails under a
temporary input-order serializer. No negative control for this follow-up was run. No source change
or further blind pass is warranted by the review. The opening arc remains unlanded.

## Media.Devices and Media.Recorder attachment proof

Baseline `df33406f9`; only `-SPEC.tsx` and `-SPEC.Debug.tsx` in each of the two `-spec/` folders
changed. Both bind paint, sizing, and tracked redraw separately per host. Devices shares the same
six preference fields, excludes the selected device, and leaves the separate React selection key
and reset behavior intact. Recorder keeps field hydration and direct debounce callbacks, with no
automatic storage projection. The stable Recorder Root forwards the existing constraints, applied
filter/zoom, and filtered stream as before; recording and acquisition were not redesigned.

The temporary `code/sys.ui/ui-components/.tmp/-devices-recorder-attachments.migration.test.tsx`
passed **1 suite / 2 steps** with `--trace-leaks` after restoring both controls. It used both
registered suites, real controller contexts, two hosts, and DomMock with fake labeled enumeration.

- Devices: a mounted list restored a saved non-default mic, accepted keyboard selection of the
  camera, saved it through the React-owned selection hook, and filtered the mic out. Checked
  240/400 sizing, repeated init, one shared projection while attached, last-detach silence, and
  reconnect projecting retained preferences rather than rehydrating. Omitting the `rowGap` field
  left stored `12` instead of `33` after reconnect.
- Recorder: checked grid, light/dark subject paint, default fill-x margin 150 and the existing
  nullish runtime fallback to fill margin 100. The fallback was injected, not reached through a
  control. Mounted the registered Debug row; fake camera/mic selections resolved and the recorder
  hook reported Idle. Pointer edits updated draft values; reset left the row mounted and its saves
  pending; React unmount wrote each queued value once, updating the applied filter/zoom and only
  redrawing the surviving host. Escaping the sizing effect repopulated size on the reset context.
  DomMock needed bound document listeners for gestures and the browser `status` global used by the
  unchanged RecorderHookView. No Recorder preview mount, capture, active recording, device
  permissions, or browser computed paint was tested. Preview prop and `onReady` preservation is a
  source comparison, not runtime validation.

Removed the probe and all its setup after restoration. Exact sizing snapshots and redraw counts
are migration evidence; retained Devices selection tests exercise fallback but do not isolate restore, Config tests
protect helper semantics, export checks protect public imports, and owner checks protect admission
and retirement. No permanent per-specimen matrix or fixture change. Retained checks: Devices,
Recorder dev export, Config, and leaf exports **6 suites / 50 steps**; owners **3 / 99**. Package
check, format, and diff passed. Scoped lint reports **eight inherited findings** on unchanged lines
(one type-only React import, one unused variable, six JSX literal-brace findings). No Git mutation.

### Devices and Recorder review adjudication

Accept the four-file migration unchanged. The blind reviewer traced renderer registration, bus
redraw, and React reconciliation; the renderer ID is not a React key. The reviewer reported
**6 suites / 50 steps** at consumer/API level and **3 / 99** at the owners, plus package, format,
and diff checks. No live HarnessHost mount or recording was independently exercised. No further
migration review or permanent specimen fixture is warranted.

Separate owner follow-ups; no source or test change authorized here:

- `Media.Devices/use.DeviceSelection.ts`: on list replacement the first effect can read the old
  index in the new list before the second effect resolves identity. Trace supports the reported
  non-default mic → reorder → wrong camera sequence. Neither specimen calls this public hook.
  Reproduce with both devices present, preserve the chosen ID if it survives, and assert the
  fallback device's identity after removal. The current preferred-camera examples do not suffice.
- `Media.Devices/-test/-use.DeviceSelection.Lifecycle.test.ts`: keep the lifecycle behavior, but
  the existing persistence/ghost setups can succeed by fallback alone. Use a controlled selection,
  isolate storage, and distinguish restoring a non-default device from recomputing the default.
- Recorder's shallow listener and the Config lists' merges from rendered `props.values` predate the
  migration. Probe two distinct edits **within one list** before debounce expiry, without another
  Debug render. The migration probe changed one control in each list and does not answer this.
  If reproduced, address the draft refresh in mounted Debug, not in attachment-owned preview work.
- A pending acquisition resolving after unmount is a separate `Media.Video/use.VideoStream.ts`
  resource-release question. Test deferred acquisition at that owner before changing cleanup.
- Keep public selection semantics, export contracts and attachment/bus owner coverage. Defer
  narrowing private function-identity checks, removing the redundant Recorder dev namespace
  identity test, and strengthening the Config serializer order input to separate owner work. Do
  not delete conversion cases solely for overlap without showing what protection remains.

The reorder sequence and draft-loss risk are source-derived, not new runtime reproductions.

## PlaybackDriver and Media.Video attachment proof

Baseline `49f8c45fa`. Only the two specimen/debug pairs changed in source. PlaybackDriver shares
`theme`, `debug`, `docid`, and `env`, retains its async factory and unawaited saved-document startup,
and keeps controller, snapshot, bundle, and decks out of storage. Its attachment keeps the grid,
fill margin 100, light subject paint, and redraw dependencies on both decks. Media.Video shares just
`theme` and `debug`; the explicit size clear, grid, theme paint, fill margin 150 / fill-x margin 200,
constraints, direct Config writes, and React-owned device and capture paths are preserved.

The temporary `.tmp/-playback-video-attachments.migration.test.tsx` in ui-components passed
**1 suite / 2 steps** with `--trace-leaks`. It ran the registered suites in real controller contexts:

- PlaybackDriver: intercepted `Sample.load` at the call boundary with a deferred fake, verified a
  single call with the saved ID before attachment and no preference projection before init, and
  released the fake after both hosts retired. Re-init and two live hosts shared one projection;
  Deck B mutation requested redraw only from the surviving host. Reconnect projected detached edits
  without reloading or recreating the decks; explicit reset cleared doc ID and both deck sources.
- Media.Video: mounted the registered Debug row with fake labeled enumeration. Camera/mic choices
  reached their signals. A brightness slider edit updated the draft immediately; resetting one
  harness host left the save pending. Unmount flushed the queued value once and updated the applied
  filter; expiry did not deliver again. The live host switched to fill-x on aspect-ratio change,
  while the reset host stayed cleared. Reconnect projected the detached debug edit and preserved
  the separately saved filter.

Negative controls removed PlaybackDriver's Deck B listener (the survivor missed its redraw) and
added a Video size effect outside attachment ownership (a reset context regained size). Restored
both and removed the probe and exclusive setup. The probe did not fetch a real bundle, mount either
subject through the real browser HarnessHost, play a deck, capture hardware, or measure computed
paint. Stable Root, controller/snapshot callback wiring, stream props, and direct zoom behavior are
source comparisons, not runtime proof. Fake enumeration exercised selection resolution, not
permissions or track cleanup.

No permanent tests or fixtures changed. PlaybackDriver tests cover controller commands, media
resolution and driver/timeline behavior independently of specimen wiring; the Config and Recorder
checks retain helper behavior and real debounced delivery at existing owners. The leaf checks
protect public imports, while the harness owner suites protect attachment admission and retirement.
The temporary counts, exact sizes, and deck identities are not permanent test contracts. Final
retained checks: **9 suites / 74 steps** and harness owners **3 / 99**. Package check, scoped format,
and diff passed; scoped lint reported 13 inherited findings on unchanged lines (one type-only
import, one require-await, one JSX boolean attribute, and ten JSX literal-brace findings).

### PlaybackDriver and Media.Video review adjudication

Accept the four-file migration unchanged. The blind reviewer independently reported **9 suites /
74 steps** at ui-components, **3 / 99** at ui-dev, both package checks and the scoped diff check.
The review traced renderer registration through frame delivery to React; it did not mount either
full subject journey. Video sizing now responds to aspect changes, not unrelated mute or draft
changes; no registered behavior requires unrelated redraws to overwrite a host size override.

Do not infer that two mounted, ready PlaybackDriver subjects settle from the two-context probe.
`Root` supplies a fresh `onSnapshot` on redraw; `usePlaybackDriver` publishes on callback identity
as well as snapshot/revision. Two mounts with distinct snapshots can alternate writes to the shared
signal. The path exists in baseline and candidate; no continuous feedback loop was reproduced.
If pursued separately, mount two ready subjects from one suite with stationary inputs and observe
whether redraws settle after an unrelated redraw. Only if the loop reproduces, try a stable
suite-local handler and repeat the same test. That is not a policy for choosing the Debug controller
when two players are active.

Two other baseline questions stay at their owners: late `Sample.load` completion after unload or a
new selection (requires deciding latest-command semantics), and replacing explicit stream A with B
in `useVideoStream` (its memo dependency uses the same value for both). Neither was executed or
changed. Keep permanent tests/fixtures unchanged for this migration. The review's test-narrowing
suggestions are separate owner work; in particular, a resolver success stub returning an asset for
any input does not protect the requested kind/path. No further migration review is indicated.

## ObjectView, Ownership, PathView, and video controls attachment proof

Baseline `78740e2bb`; only the four specimen/debug pairs changed. ObjectView has no shared
projection or reset; its synchronous optional initializer still receives the same signals that
render the inspector. Ownership keeps its async factory, theme/debug storage, and centered 360
width. PathView keeps the existing five-field projection and optional segment callback. Video
controls share the existing preferences (including nested background), not the video signals;
width no longer reasserts on unrelated redraw. Preserve the explicit size clears for ObjectView,
PathView, and video controls, and the first three specimens' subject paint override. Video controls
continue setting host theme without a subject override. No component, API, or fixture changes.

The temporary `.tmp/-object-path-controls-attachments.migration.test.tsx` in ui-components passed
**1 suite / 4 steps** with `--trace-leaks` using real registered suites and controller contexts:

- ObjectView: exercised the optional initializer, explicit clear of a seeded size, an expanded
  nested inspector node in DomMock, stable rendered component type on re-init, detached redraw
  silence, and retained theme/show inputs on reconnect without storage.
- Ownership: hydrated stored `false`, checked size and paint, one shared projection across two
  hosts/re-init, last-detach silence, and reset projected on reconnect without losing an unrelated
  stored key. This used renderer props, not mounted Ownership UI.
- PathView: started with the stored click handler off, enabled it while detached, reconnected and
  used focused Enter on a mounted segment. The existing handler received the full and partial path.
- Video controls: focused Enter on mounted Play and Mute changed the transient signals and redrew
  only the attached host without writing preferences. Nested blur persisted without losing zero
  opacity or false shadow. Width changed only on the live host; reconnect retained detached width
  and time edits. Reset restored the initial current time, duration, and buffer. Seek forwarding
  is unchanged by source comparison; no seek gesture, browser harness, or computed paint was run.

Negative controls caught escaped ObjectView redraw (5 events vs 3), omitted PathView click-handler
projection (stored false vs true), and omitted video background blur projection (stored 4 vs 8).
Restored all controls and removed the probe. No permanent specimen test or fixture was added:
Button owner tests protect activation and keyboard behavior; public leaf checks protect import
contracts; harness owner suites protect admission, sharing, and retirement, not these consumers'
wiring. Retained **3 suites / 45 steps** at ui-components and **3 / 99** at ui-dev passed. Package
check, scoped format and diff passed. Scoped lint found 12 inherited diagnostics on unchanged
lines (four type-only imports, one require-await, and seven JSX literal-brace findings).

### ObjectView, Ownership, PathView, and video controls review adjudication

Accept the eight-file migration unchanged. The video width effect reads only `p.width`; Play, Mute,
and seek affect playback, not sizing. Unlike baseline, an unrelated playback update does not
reapply the configured width over a host override. This is intended. The reviewer traced that
sequence from source; it was not an executed host-size override test.

The blind reviewer reported **6 suites / 60 steps** across ui-components runs, **3 / 99** at
ui-dev, and successful checks of both packages. Neither pass exercised a complete browser
HarnessHost redraw through focus retention and seek; the mounted segment and Play/Mute interactions
above are implementation evidence, not independent reruns. No new permanent tests, fixtures, or
second review are warranted for this migration. Suggestions to narrow inherited style-string,
sample-shape, or identifier-length assertions are separate from the source unit.

### ObjectView and PathView Root factoring

After the blind review, moved both render bodies into stable suite-local `Root` components in the
UI template shape. The attachment options and tracked effects did not change. A temporary
`.tmp/-object-path-root.migration.test.tsx` passed **1 suite / 2 steps** with `--trace-leaks`: after
repeat init the mounted ObjectView outer node stayed in place and showed the new expansion, and the
same mounted PathView segment became enabled. The probe submitted elements returned by the real
registered renderers to one React root; it did not exercise the browser bus-to-renderer cycle. The
probe was removed. This factoring was locally verified, not part of the earlier blind diff.

### Video Decks and Element attachment proof

Each specimen attaches once per init. Both retain grid registration without a size write and
separate theme paint (subject light override `1`) from redraw. Decks remains async; Element stays
synchronous, seeds its player as before, and chooses the controlled branch at renderer invocation.
Each factory owns distinct shared effects for preference projection and player inputs.
Deck URLs observe the base and both paths. Element sync observes its existing controlling inputs
only while controlled; React still owns the file-size probe, player hooks, and telemetry.

Temporary `code/sys.ui/ui-components/.tmp/-decks-element-attachments.migration.test.tsx` passed
**1 suite / 2 steps** with `--trace-leaks` after both negative controls were restored. It loaded the
registered suites into real controllers, counted projection attempts before deduplication, and
mounted their returned renderers alongside the real debug controls in DomMock:

- Decks: first attach populated both sources; repeat init and second host did not restart the
  writer or URL sync. The active-deck button persisted without overwriting custom host paint.
  Retiring one host stopped its paint/redraw while the other still updated Deck B. Last detach
  stopped both shared effects; reconnect projected detached edits into the same deck signals.
  The debug reset preserved path signal identity and updated the source and storage.
- Element: an uncontrolled source change reached the mounted video without touching the player
  signal. The debug toggle switched branches without repeating the file-size probe for the same
  URL. A persisted zero-opacity edit did not overwrite a player source override. Telemetry did
  not write preferences or send harness redraws. Retirement paused projection and input sync;
  reconnect used the same player, applied retained input and `false` interaction preference, and
  preserved current time. Debug reset returned the subject to the uncontrolled branch.

An unowned Decks URL effect updated both sources after last detach and failed the detached-source
assertion. Adding an appearance dependency to Element's input effect overwrote the controlled
player source override on an opacity-only edit. Both changes were restored. The probe manually
submitted registered renderer elements to React, used a fake HEAD response, and did not exercise
native playback, a completed seek, a real endpoint, or the live HarnessHost redraw-to-render cycle.

Removed the probe and its exclusive setup. No permanent specimen lifecycle tests were added.
Retained checks passed **4 suites / 42 steps** (crop, control-delay cleanup, player commands, and
public exports) and **3 / 99** at the harness owners. The ui-components package check, four-file
format and diff checks passed. Scoped lint has 13 inherited diagnostics, down from 14.

### Video Decks and Element review adjudication

Accept the four-file migration unchanged. The blind reviewer reported **4 suites / 42 steps** at
ui-components, **3 / 99** at ui-dev, both package checks, and a clean scoped diff check. These
runs did not mount the registered video specimens or count preference writes. The mounted proof
above belongs to the implementation pass. Its counter was installed before each `suite.init()`;
Decks exercised two hosts, Element one. Element retained the mounted video on an uncontrolled
source edit and replaced it on a mode switch. Neither pass established native command consumption
or the full HarnessHost redraw-to-render cycle.

The existing synchronization groups are intentional migration boundaries, not independent
per-field guarantees: changing B’s path recomputes both deck sources, and changing a controlled
Element source reapplies the other player inputs, including mute. Both match the baseline;
changing either would be a separate control-policy decision. No correction, permanent specimen
matrix, or second blind pass is warranted. Keep the crop, control-delay, command, export, and
harness lifecycle protections. Possible pruning of duplicate crop clamps, the player ID-length
threshold, and incidental harness assertions is separate test maintenance, not a landing blocker.

### YouTube, Preload, and Prose attachment proof

The four registered specimens attach once per init. YouTube and both Prose specimens share only
existing preference projection and own theme paint and redraw per host. YouTube preserves the
size clear and grid; Measure retains async setup and the default fill margin. Markdown resizes
only when viewport changes, not on content, debug, or theme changes. Preload's ephemeral
attachment owns its one-time size clear/grid and tracked redraw, but no renderer or storage;
the button still opens a separate portal with the selected lifetime.

Temporary `code/sys.ui/ui-components/.tmp/-youtube-preload-prose-attachments.migration.test.tsx`
passed **1 suite / 4 steps** with `--trace-leaks` after all controls were restored. It used the
real registry, controllers, mounted debug rows, and registered subjects in DomMock. The three
preference counters were installed before `suite.init()`.

- YouTube: saved source rendered in the iframe; the debug source control updated the same node
  and projected preferences without repainting an overridden host background. Repeated init and
  a second host kept one writer. Reset retired only the first host's paint and redraw, then last
  detach stopped writes and reconnect projected retained edits through the same signals.
- Preload: init left no subject renderer and opened no portal. Lifetime changes did not clear a
  subsequent host size. The real debug button opened a portal with no timeout; it survived harness
  reset while later lifetime edits no longer sent redraws. Reconnect retained the edited setting;
  disposal through the portal's own lifecycle removed it.
- Markdown: the hydrated task-state sample rendered the switch override. A mounted control selected
  the scrolling sample and updated content and viewport together. A value-only edit reached the
  subject and sent a redraw without a write or size/paint change. Retirement stopped sizing,
  redraw, and persistence; reconnect applied retained selection, and mounted reset restored prefs.
- Measure: the registered subject retained fill/grid and saved paint, React reconciled its existing
  node through a mounted debug reset, and detached edits projected only after reconnect.

The probe caught three negative controls: omitting YouTube's size clear left the previous width
320; unowning Preload's redraw sent an event after reset (`3` vs `2`); broad Markdown sizing replaced
an overridden width 400 with fill. All three changes were restored. The probe manually submitted
registered subject renderers to React, not via a live HarnessHost. It did not navigate to YouTube,
exercise native playback or measure actual scroll geometry, or run a finite Preload timeout.

Removed the probe and all exclusive setup. No new permanent tests: the removed checks were
migration wiring and current examples; the retained Markdown tests still protect renderer
semantics, override dispatch, fallback and unsafe-link handling, and the owner suites protect
attachment/admission/retirement. Existing sample-specific checks and export checks were not changed.
Retained Prose and leaf-export checks passed **16 suites / 66 steps**, owner checks passed **3 / 99**
(both with `--trace-leaks`), both frozen package type checks passed, as did eight-file formatting
and the diff check. Scoped lint has seven inherited findings, down from nine. No independent review
was run in this implementation pass.

### YouTube, Preload, and Prose review adjudication

Accept the eight source files unchanged. The independent reviewer reported **16 suites / 66 steps**
for Prose and leaf exports, **3 / 99** at the harness owners, both frozen type checks, formatting
and a clean scoped diff check. The review traced the registered consumers but did not mount them.
The implementation probe above independently distinguishes a projection attempt from storage
initialization, observes an iframe node across a source edit, and observes the real no-timeout
portal surviving controller reset in DomMock. Neither pass establishes live browser navigation,
visual layout, or a full HarnessHost redraw-to-render cycle.

No permanent test or fixture change is needed for this migration. The named viewport catalogue,
hashed-link substrings and exact canary copy/count in `Prose.Markdown/-test/-spec.samples.test.tsx`
are candidates for separate test maintenance. Keep visible fallback and surviving content, safe
links, inert task-state controls, export contracts and distinct lifecycle/command ordering protected
when assessing any narrowing. The fixture observation limit is real: `specimenFixture` counts after
suite initialization, and `hostFixture.subject()` evaluates rather than mounts. The temporary proof
installed each persistent writer counter before init and mounted the relevant returned elements;
no general fixture expansion is required. No source correction or additional blind pass requested.

### Sheet, Slider, Spinners.Bar, and Splash attachment proof

The four registered specimens attach once per init. Sheet, Slider, and Spinners.Bar are ephemeral;
Splash remains async and shares only the existing preference fields. Paint and tracked redraw are
separate; Slider retains host-only theme paint, while the others keep the light subject override.
Subject sizing, optional factory initializers, and React-owned work stay in place.

Temporary `code/sys.ui/ui-components/.tmp/-sheet-slider-spinner-splash-attachments.migration.test.tsx`
passed **1 suite / 4 steps** with `--trace-leaks` after restoring the negative controls. It loaded
real registered suites into controllers and mounted the registered subjects and debug rows in DomMock:

- Sheet kept the 390 × 844 grid, orientation controls and debug visibility toggle. The mounted
  debug toggle exercised presence exit and re-entry using the JS animation path. A mouse down
  inside the sheet still did not change the showing signal: the existing handler writes to a
  detached snapshot. Reset stopped paint/redraw, and reattachment applied the retained theme.
- Slider kept the 350-wide grid, preset tick and zero opacity, and percent feedback from pointer
  down/up at measured fixture width. A disabled gesture left percent unchanged. Theme changes did
  not alter a custom subject background. Retirement stopped redraw; reconnect retained zero.
- Spinners.Bar loaded the actual BarLoader inside React. The bar survived width/transparency edits,
  same-context re-init, and reattachment when the React root remained mounted. Width caused one
  redraw after repeat init; a post-reset width edit caused none. Layout retained fill and its margin.
- Splash's projection counter was installed before `suite.init()`. Same-context repeat init and
  two hosts shared one initial attempt; one retired host stopped redrawing while its survivor
  still projected a query edit. Last detach stopped writes, and reconnect projected retained
  values. The mounted link showed the saved custom package and normalized query. The keyboard
  listener sampled `keyboardEnabled` on mount as before: save suppression persisted across host
  retirement while mounted and stopped on React unmount. The mounted reset restored preferences.

The negative controls caught Slider inadvertently repainting the subject (`0` vs `'lime'`), a raw
spinner redraw effect accumulating on repeat init (`4` vs `3` events), and Splash dropping query
projection (`2` vs `3` write attempts). All three were restored. The probe manually rendered the
registered elements, used synthetic pointer down/up and mock keyboard events, and did not verify
browser dragging/capture, native animation/CSS, navigation, or the live HarnessHost redraw cycle.

Removed the probe and its exclusive setup. No new permanent tests: the temporary evidence covers
consumer wiring and incidental sample details. Existing stack behavior and package exports, plus
attachment/admission/retirement and keyboard navigation, remain protected by their owner suites.
Final frozen cached checks passed **3 suites / 49 steps** in ui-components (Sheet, Media.Config and
leaf exports), **4 / 105** in ui-dev (three lifecycle suites and keyboard), both package type checks,
eight-file formatting, and scoped diff check. Scoped lint has 12 inherited findings, down from 17.
No independent review was run in this implementation pass.

### Sheet, Slider, Spinners.Bar, and Splash review adjudication

Accept the eight specimen files unchanged. The independent review reported **3 suites / 49 steps**
for ui-components and **4 / 105** for ui-dev, both frozen package checks, eight-file formatting,
and a clean scoped diff check. It traced the four consumers from source; the mounted DomMock
observations above belong to the implementation pass. Neither pass tested native pointer capture,
a pending spinner import across unmount, or live HarnessHost redraw delivery. Retirement stops new
attachment work; it does not retract emitted events, unmount React, or undo commands.

Keep the existing owner coverage without a permanent per-specimen matrix. Three findings are
separate work, not conditions of landing: (1) Sheet’s two subject mouse handlers write the render
snapshot instead of the showing signal; verify both hide and reopen if corrected. (2) The first
two bus admission tests compare entire `ctx.is` records; narrowing to `attachable` should preserve
every sampled phase. (3) The Media.Config filter-order case supplies values in expected output
order; scramble insertion order and verify it rejects caller-order serialization. The latter two
are test-quality observations, not executed negative controls for this migration. No source
correction or further blind review is warranted.

### Text.Ellipsize and Text.Input attachment proof

Only the two specimen/debug pairs changed. Ellipsize keeps its async factory, existing five-field
projection, and grid without harness theme paint. Width alone drives sizing. Input stays sync;
its existing projection still excludes debug, prefix, suffix, and redraw. Theme alone drives host
paint, including the lighter dark background; subject paint is untouched. Fill-x/grid and margin
150 remain. Stable Roots leave measurement, input events, focus, and caret handling with React.

Removed `.tmp/-text-attachments.migration.test.tsx` after **1 suite / 2 steps** passed with
`--trace-leaks` on the restored tree. It loaded both real registered suites into controllers and
mounted their subject and debug elements in DomMock. Counters installed before `suite.init()`
observed zero factory-time projections and one first-attach attempt despite repeat init and a
second host. In both suites resetting one host stopped its redraw while the survivor still
projected; last reset stopped projection, and reattach projected retained memory. Ellipsize showed
the hydrated and selected sample text; the mounted width control resized without changing host
paint. Input preserved its DOM node across a mounted prefix edit and reattach in the same React
root. A synthetic input event changed the controlled value and stored it; the saved `false`
spellcheck and existing stored debug field survived. The prefix edit caused no storage attempt.

Restored two negative controls: sizing inside broad Ellipsize redraw reset the externally set 410
width to 280 on a text edit; paint inside broad Input redraw reset a custom `tomato` host to
`rgb(45, 53, 72)` on a prefix edit. The probe manually reconciled the registered elements; it did
not prove live HarnessHost redraw delivery, browser font measurement/truncation, or native caret,
focus, or paste behavior.

No new permanent tests or fixture helpers: keep release and admission behavior in the harness
owner suites; the removed checks exercise the migrated wiring and sample-specific controls. Final
frozen cached runs passed **6 suites / 93 steps** in ui-components (leaf exports, Text.Label,
Anchor truncation) and **3 / 99** in ui-dev (attachments, admission, retirement), plus both package
type checks, four-file formatting, and scoped diff check. Lint reported five inherited findings:
Ellipsize's async setup without await, its type-only React import, and three JSX literal braces.

### Text.Ellipsize and Text.Input review adjudication

Accept the four specimen files unchanged, including Input's plain `props` property. It exposes the
same signal bag; no caller relies on the former getter. The independent review against `4825b63e7`
found no migration blocker or attributable test/fixture residue. It reran **6 suites / 93 steps**
in ui-components and **3 / 99** in ui-dev, both frozen type checks, scoped formatting and diff checks.
Its consumer traces were source-derived; the mounted DomMock results above were from implementation,
not an independent browser run.

Keep the existing owner coverage without a new two-specimen matrix. Two baseline test findings
belong to separate work: in `Text.Label/-test/-spec.test.tsx`, narrow sample counts, row ordinals,
and exact copy while retaining hydration, stored selection, reset, and activation behavior; in
`Anchor/-test/-ui.truncate.test.tsx`, keep native anchor identity and verify the current decorative
marker and accessible hint semantics instead of pinning descendant identity. Neither needs a
source change or another review pass for this migration.

### Tree, Vimeo, and Markdown help attachment proof

At `c77a41ccb`, the eight specimen files moved automatic projection, paint, and redraw into
attachments. TreeView.Index keeps the YAML getter and a separately tracked, generation-owned
path observer; TreeView.Index.Item preserves the explicit size clear and padding getter and still
does not project `selected`. VimeoBackground has no storage; its mounted iframe still supplies the
API through `onReady`. Markdown keeps its async factory, sample selection/reset, and initial
`0.03` traceline, without pinning that color on later theme transitions.

The temporary `.tmp/-tree-vimeo-help-attachments.migration.test.tsx` loaded all four registered
suites through real controllers and passed **1 suite / 4 steps** with `--trace-leaks`. Counters
installed before factory setup saw no automatic projection. TreeView.Index shared one writer and
observer across repeat init and two hosts. The survivor kept projecting, final reset stopped both,
and reattachment projected retained path state. Item setup cleared a preexisting width of 600;
the evaluated Root preserved disabled state and padding, and a selected-only edit did not write.
DomMock mounts exercised the Vimeo iframe/API handoff and both Markdown samples; the latter used
separate mounts after a direct signal edit and also verified persisted selection and reset. Vimeo
opacity changes did not repaint the host or redraw after retirement. The probe awaited DomMock
teardown to drain Happy DOM's iframe timer. No live Vimeo playback, remote API response, mounted
tree navigation, or live HarnessHost redraw delivery was exercised.

Restored negative controls caught an extra path log after final reset (`[2, 3]` instead of
`[2, 2]`), retention of width 600 when the explicit size clear was omitted, and the wrong dark
traceline (`0.03` instead of `0.08`) when the initial override was made reactive. The restored
probe passed and was removed along with its exclusive setup. Existing leaf API, tree chevron,
Markdown composition, and harness lifetime tests protect their owners; no permanent per-specimen
coverage or fixture change was warranted. Frozen cached verification passed **4 suites / 66 steps**
in ui-components and **3 / 99** in ui-dev, plus both type checks, eight-file formatting, and diff
checks. Scoped lint reported ten inherited findings. This is implementation evidence, not an
independent review or landing record.

### Tree, Vimeo, and Markdown help review adjudication

Accept the eight specimen files unchanged against `c77a41ccb`. The independent reviewer reran
**4 suites / 66 steps** in ui-components and **3 / 99** in ui-dev, both frozen type checks,
formatting, scoped diff, and lint (ten baseline diagnostics). Their four consumer traces were
source-derived; the DomMock mounts above belong to the implementation pass. The review found no
new test or fixture residue and no reason for another migration review.

Keep the component and harness owner tests. Two baseline findings are separate from landing:

- `dev/m.Help.Markdown/-test/-.test.tsx`: the partial inline-code override case checks only link
  text and href, which `Prose.Markdown`'s fallback anchor also supplies. Check `_blank` and `rel`
  token membership after the partial override. Verify that dropping the untouched default link
  renderer fails the case. Reassess exact typography and markup expectations against their own
  contracts rather than changing renderer behavior here.
- `ui/TreeView.Index/-test/-u.chevron.test.tsx`: the empty `resolveChevron` suite exercises
  nothing. Remove only that block in owner cleanup; retain the `resolveShowChevron` mode cases.

### Webfont and CSS attachment proof

Against `32af16902`, only four specimen/debug pairs changed under ui-components. WebFonts,
CSS.Scroll, and React.useWebFont attach their existing preference projections. Container remains
ephemeral; its old theme helper supplied reactive redraw even though its separate redraw effect
read no signals. The replacement tracks theme explicitly. No font hook, size observer, or CSS
rule moved into the harness.

Removed `.tmp/-webfont-css-attachments.migration.test.tsx` after **1 suite / 4 steps** passed on
the restored code with leak tracing. It loaded all four registered suites, used real controllers,
and mounted subjects in DomMock. Pre-init counters saw no automatic preference projections.
WebFonts retained the 640-wide grid and saved sample; repeat init and a second host shared one
writer, retirement preserved the survivor, and reconnection projected the detached text edit.
Both font samples produced `@font-face` declarations on mount. Container retained its heading
node and changed its container class after a theme edit and manual reconciliation; reset stopped
new raw redraw requests. Scroll restored `Scroll: false`, passed it to the subject, and projected
edits and reset while keeping fill-y and the default margin. The hook sample cleared a preexisting
600-wide size, and detached debug edits did not overwrite stored preferences.

Three negative controls failed as intended: broad WebFonts paint replaced an independent host
background on an italic edit; removing Container's theme read dropped the theme redraw; omitting
useWebFont's explicit size clear retained width 600. All were restored before the last probe run.
This was not proof of browser font download or glyph selection, container-query breakpoints,
native scroll geometry, or animation-frame redraw delivery through a live HarnessHost.

No permanent test or fixture change. Keep leaf/bundle public wiring, React hook integration, and
harness acquisition/admission/retirement coverage at their owners. The temporary sample, layout,
and projection checks do not warrant a per-specimen test matrix. Retained frozen, cached tests:
ui-components **2 suites / 56 steps**, ui-react **1 / 7**, ui-dev **3 / 99**. Both ui-components
and ui-dev type checks, eight-file formatting, and scoped diff check passed. Scoped lint reports
eight inherited diagnostics. Independent review and landing are separate.

### Webfont and CSS review adjudication

Accept the eight specimen files unchanged against `32af16902`. The independent review reran
ui-components **2 suites / 56 steps**, ui-react **1 / 7**, and ui-dev **3 / 99**, plus both
requested type checks, formatting, scoped lint and diff checks. The eight lint findings are
inherited. The reviewer traced the four consumers from source; the registered-suite DomMock
mounts recorded above were implementation evidence. No further migration review or permanent
per-specimen test is needed.

Keep test maintenance separate. At the bundle owner, preserve detection of a swapped public
font mapping when reassessing internal alias identities. At the hook owner, keep the injection
call count for equivalent rerenders: one style tag can hide repeated injection attempts. Review
CSS serialization and cache-key assertions against injector-owner coverage before narrowing
anything, and simplify the identical `swap` branches in the test input. The admission assertion
about the whole `ctx.is` object is the existing follow-up: preserve every observation boundary
when narrowing to `attachable`. None changes the landing scope.

### Pointer, SizeObserver, and Schedule migration

The six specimen files migrate automatic effects only. Pointer retains both React samples, the
explicit size clear, and initial-only subject paint; SizeObserver retains its React observer and
fill/grid. Schedule retains its synchronous factory, one-time `Schedule.frames(2).then(api.run)`,
explicit run/reset, and 400-wide grid. Only theme is projected; marks drive redraw, not paint or
storage. The inventory is 62 reviewed (61 adopted, Icon no change); this unit remains unlanded.

The temporary registered-suite DomMock probe passed **1 suite / 3 steps** with leak tracing.
Pointer mounted both subject and footer and used a direct telemetry edit to verify one redraw
on re-init, no repaint, and no redraw after reset. An injected ResizeObserver delivered two rects:
the still-mounted sample updated after harness reset without a bus redraw, then unmount disconnected
its observer. Schedule completed once before host init without projecting theme; repeat init and
two hosts kept one projection, reset retired only its host, and reconnect projected the in-memory
edit. The run command updated marks without repainting or writing prefs; reset cleared marks and
restored the default theme. The startup observation waited for actual completion since frame hops
alone did not flush the macro turn. The probe did not exercise native drag/capture, browser resize
geometry, browser frame timing, or live HarnessHost redraw delivery.

Negative controls detected a retained Pointer width of 600 without the explicit clear, two
post-reset SizeObserver redraw requests with a loose effect, and a timeout when Schedule startup
was removed. Restored all three controls, reran the probe, and removed it. Keep the existing
package export boundary, pointer interaction, Schedule turn/queue, and harness lifecycle tests
at their owners rather than freezing sample defaults and layout in a new matrix. Final retained,
frozen/cached tests with leak tracing: ui-components **1 / 55**, ui-react **2 / 20**, std **7 / 57**,
ui-dev **3 / 99**. Both ui-components and ui-dev type checks, six-file formatting, and diff check
passed. Scoped lint findings are inherited: three type-only imports and ten JSX brace diagnostics.
Independent review is separate.

### Pointer, SizeObserver, and Schedule review adjudication

Accept the six specimen files unchanged against `1b25b5a4f`. The independent reviewer traced
all three registrations from source and reran the retained suites (231 steps), both frozen type
checks, formatting, lint, and diff checks. No new lint finding or test residue. The reviewer did
not mount the specimens; the DomMock observations above remain implementation evidence only.
Reset retires the addressed host's effects, not a mounted hook or a pending Schedule run. No
additional migration test or review pass is warranted.

Two separate owner-test follow-ups: the drag fixture removes by event type without matching the
callback, so asserting an exact list of event names can miss a leaked session listener. Test that
actual session registrations are gone after mouseup or touchcancel. In the Schedule authority
suite, reassess the assertion `scheduler.name === 'fn'` separately from the callback, awaitable,
and host-binding contracts. Neither follow-up changes this landing unit.

## Files.InfoPanel attachment proof

The registered `sys.ui: Files.InfoPanel` specimen retains its async setup, controller, stable Root,
360-wide grid, hydration, and explicit transport commands. The factory has one shared preference
writer while hosts are attached; each host owns its theme paint and broad redraw separately.
Snapshot changes redraw but neither persist nor repaint. Harness retirement leaves controller work
and the module-scoped transport alone; Debug reset still calls explicit disconnect.

The temporary `code/sys.ui/ui/.tmp/-infopanel-attachments.migration.test.tsx` passed with frozen,
cached-only checks and leak tracing. It counted `store.change` calls from before suite init, ran
repeat init and two public harness hosts, reset one host then both, and reconnected the same factory
without rehydration. It checked saved `false`, title/fields/event hydration, stable renderer type,
subject props, and controller revision after detach. A fake websocket client let a pending
capability lookup finish after reset and verified only explicit disconnect closed it. Three
restored controls caught early projection, snapshot-triggered repaint, and reset-triggered close.
The probe observed harness state, redraw events, and returned JSX; it did not mount React, paint a
browser frame, or open a live websocket.

The temporary probe was removed. Retained owner tests: Files API/controller/items/render
**4 passed / 21 steps**, harness attachments/admission/retirement **3 passed / 99 steps**. Both
frozen type checks, scoped formatting, and `git diff --check` passed. Scoped lint reported six
inherited diagnostics: the type-only React import, async factory without `await`, and four JSX
literal braces. No test, fixture, registry, controller, or transport change is retained.

### Files.InfoPanel review adjudication

Accept the two source blobs unchanged (`-SPEC.tsx` `d238c6ba8`, `-SPEC.Debug.tsx` `8daa473bf`).
The intervening passkey commit did not change the candidate or its lifecycle owners. The independent
review traced reset, reattachment, and transport ownership and ran the Files and harness owner tests
(4 suites / 21 steps and 3 suites / 99 steps). It did not exercise the registered suite. The
implementation probe above supplies that separate evidence; neither pass establishes browser paint
or live transport delivery. No permanent specimen test or further review round is needed.

Keep controller-toggle, public export, and lifecycle-owner coverage. Separately, consider loosening
item-copy and render-structure assertions while preserving field order, action selection, full error
tooltip text, and status-label visibility. Transport labels alone do not prove callback delivery.
Explicit disconnect or Debug reset racing a pending connect can publish stale state in `-u.connect.ts`;
that is an inherited command-ordering issue, not a reason to disconnect on harness retirement.

## Files.InfoPanel.Config attachment proof

The registered `sys.ui: Files.InfoPanel.Config` specimen retains its async setup, stable Root,
360-wide grid, and existing cursor and item callbacks. One factory-local writer projects
preferences while any host is attached; each host owns its theme effect and redraw separately.
Cursor enablement persists; the cursor model is memory-only and survives harness reattachment.

The temporary `code/sys.ui/ui/.tmp/-infopanel-config-attachments.migration.test.tsx` passed (1 test,
frozen/cached-only with leak tracing) and was removed. It seeded `reorder: false`, `cursorEnabled:
true`, and `['error', 'title']`, counted `store.change` attempts before init, repeated init, and
ran two public hosts on one factory. A cursor-only update redrew both hosts without starting a
projection or changing the subject background. The probe mounted the registered subject under
React/DomMock and dispatched Option+Enter from the current row with the cursor root focused. The
real handler inserted a divider after `error`; the new order reached storage. Without focus, the
host keyboard-entry listener could consume the key without inserting. Restored controls caught an
omitted item projection and cursor-triggered paint. Reset of A silenced A but left B active; last
reset stopped projection, and reconnect projected retained signals without losing order or
rehydrating. This is mounted DOM and harness-state evidence, not native browser paint or drag proof.

Keep the Config cursor/divider/fields tests (**3 passed / 51 steps**) and harness attachment,
admission, and retirement tests (**3 passed / 99 steps**). Both frozen type checks, scoped format,
and diff checks passed. Scoped lint reported three inherited diagnostics (type-only React import,
async factory without `await`, and JSX literal braces). No new tests or support code remain.

### Files.InfoPanel.Config review adjudication

Accept the reviewed source blobs unchanged (`-SPEC.tsx` `bbdefd899`, `-SPEC.Debug.tsx` `14f202a65`).
The intervening Passkey commit `ff06e4d1b` changed neither those files nor their owners. The
independent review found no source defect or residue, reran the Config and harness owner tests
(3 suites / 51 steps and 3 suites / 99 steps), and did not run the registered journey. The mounted
probe above supplies that separate proof: it set the current cursor model directly, then used the
real focused Option+Enter handler and verified the resulting items in storage. This establishes
the registered callback-to-storage path, not Option-click entry or native browser paint. The
workbook requires a real item change or divider insertion, not every way to enter the cursor.
Keep the existing owner tests; no new specimen matrix or further pass is needed for this unit.

## MySample keyboard attachment proof

The registered `dev.sample.MySample` suite installs its existing `CMD + KeyK` logger through a
suite-local `Spec.attachments()` owner. The attachment effect releases only the handle returned by
`Keyboard.on`. The React `useKeyboard` hook, shared monitor, context event view, state, layout,
debug commands, and delayed renderer were not changed.

The temporary `code/sys.ui/ui-dev/.tmp/-mysample-keyboard.migration.test.ts` loaded the actual
registry entry into a real harness controller. It sent one matching DomMock keydown (with keyup
for release) at each checkpoint and verified that reset kept the same context without emitting
`dispose$`. The unpatched specimen failed: it logged twice after repeat init, still logged twice
after reset, and logged three times after reconnect. With the fix, log counts were `1, 0, 1, 0`
after repeat init, reset, reconnect, and disposal. An independent subscription to the same chord
received one delivery at every checkpoint, including after disposal. This proves DomMock event
delivery through the registered suite, not a React mount or a native browser shortcut.

- **Keep:** the headless visual-spec registry check for loading/execution, the attachment and bus
  tests for replacement/admission/retirement, and the keyboard owner tests for matching, disposal,
  propagation, and harness navigation. None of those is a substitute for the registered probe.
- **Narrow:** no pre-existing assertions were touched; no probe assertion earns separate permanent
  coverage tied to this sample's chosen chord and log text.
- **Remove:** the one-step migration probe and its exclusive setup; no retained test, registry,
  fixture, or owner-code changes.

On the retained tree, `@sys/ui-dev` passed 5 suites / 106 steps and its frozen type check;
`@sys/ui-dom` passed 7 keyboard suites / 37 steps. `git diff --check` passed. Scoped format and lint
flagged only unchanged lines (import order, trailing commas/spacing, comment placement, and seven
lint diagnostics); those were left outside this unit.

## Automerge Repo, Layout, and Binary attachment proof

The three registered specimen/debug pairs now use an inert factory-local preference projection
and separate attachment-owned theme and redraw effects. Their synchronous setup, repo construction
and identity, and header/footer renderers remain independent of attachment retirement. Repo's
sync and server-info commands were not changed. Layout retains its default fill margin and debug
width; Binary's document signal stays transient.

The temporary `code/sys.driver/driver-automerge/.tmp/-repo-layout-binary-attachments.migration.test.tsx`
loaded the three actual lazy registry entries, used public harness controllers and isolated
DomMock storage, and configured real local repos with fake IndexedDB and no network adapters
through the existing `TestConfig.web` test configuration. It counted `store.change` calls before
init, redraw events, and theme-application calls separately. It verified one writer and one
reactive effect per host after repeated init; reset of A left B active; reset of B stopped writes
and redraws; re-init projected retained signals with the same Root and repo. Both host size and
grid declarations were checked. Repo's `noRepo` changed the subject prop without touching its
repo; Layout kept its slots and persisted sidebar width `0`; Binary passed a real local document
ref to the subject without persisting it, and persisted a changed path separately. The probe
inspected rendered props and harness effects, not mounted React, native paint, or live sync.

Three controls failed at the intended assertions: a pre-attach Repo writer counted `1` instead
of `0`; Layout's sidebar update repainted both hosts when paint was merged into redraw; dropping
Binary's path projection still redrew but produced no persistence attempt. All controls were
restored and the probe passed again (1 suite / 3 steps), then was removed with its exclusive setup.

- **Keep:** repo event lifecycle coverage for subscriber disposal, Layout defaults and public UI
  exports for their API contracts, Binary format detection for content routing, and harness
  attachment/admission/retirement tests for the shared mechanism. None proves specimen wiring.
- **Narrow:** no existing tests changed. Root identity, sample sizing/slots, and preference
  payload checks were migration proof, not permanent assertions against the sample catalogue.
- **Remove:** the registered probe; no retained tests, fixtures, registry changes, or support
  seams were added.

Retained checks: driver 4 suites / 19 steps; harness 3 suites / 99 steps. Frozen cached-only
source checks for both modules and `git diff --check` passed. Scoped format flagged only existing
import order in the three specimens; lint flagged nine unchanged React import/JSX diagnostics.

## Automerge Card attachment proof

Card keeps one preference projection and one selected-document observer across its live hosts.
The observer disposes the old event stream on document replacement and the current stream on
last detach. Each host owns theme application separately from broad redraw. The async setup,
`window.repo`, 520 × 350 grid, debug header controller inputs, and explicit edit commands remain
unchanged; retirement does not own the repo or the React effects.

A temporary registered-suite probe, `.tmp/-card-attachments.migration.test.tsx` in
`driver-automerge`, loaded the real Card entry through `Specs`, used two public harness controllers,
isolated storage, and real local documents backed by fake IndexedDB with no network adapters.
It counted persistence attempts, observer revisions, host redraws, and theme application separately.
It verified no pre-init projection, one writer through repeat init, silence from the replaced
document, one redraw per live host from the current document, and the surviving host after the
first reset. The last reset silenced both documents without disposing the repo. Reconnect used
the same Root, repo, and signals, projected the retained textbox, and resumed current-document
redraw. An independent document subscriber confirmed patch delivery even in the silence cases.
This checked rendered props and harness effects, not mounted React, native paint, or live sync.

Omitting event cleanup made an old-document patch increment the revision and redraw both hosts.
Leaving the effect unowned kept replacement working, but a current-document patch still
incremented the revision after last detach, even with zero host redraws. Both controls were
restored; the probe passed (1 suite / 2 steps) and was removed with its inline setup.

- **Keep:** existing document/repo event disposal and harness ownership tests; they do not prove
  Card wiring. No existing tests were changed.
- **Remove:** the temporary journey. No permanent fixture, assertion, registry change, or seam.

Retained checks: driver 5 suites / 30 steps; harness 3 suites / 99 steps; frozen cached-only type
checks and `git diff --check` passed. Scoped format flagged inherited import order in the specimen;
scoped lint reported seven inherited findings. The document-events suite emitted a teardown sync
warning but passed.

## Automerge worker Repo, Document, and Document.Id attachment proof

Each registered specimen has one factory-local preference projection while attached, plus one
shared event observer. Host theme and broad redraw remain separate. Repo and Document observe repo
events (100 ms); Document.Id observes only the selected doc (50 ms). Retirement unsubscribes the
downstream debounce before disposing the event view, so upstream completion cannot flush a queued
revision. No worker, repo proxy, document proxy, or React controller is retired by the specimen.

The temporary `driver-automerge/.tmp/-worker-attachments.migration.test.tsx` loaded all three lazy
registrations through `Specs`, with two public harness controllers, isolated preferences, and real
local worker threads using in-memory repos and no sync endpoints. Repo and Document used injected
repo wire events at the real client port for precise timing; an independent subscriber confirmed
delivery. Document.Id used real worker-backed documents and observed the proxy change stream
independently, including its optimistic local delivery. This did not prove browser worker bundling,
remote delivery, mounted controllers, or native paint.

- All three: no pre-attach projection, one writer through repeat init, one surviving host redraw
  when a queued event crosses the first reset, and no revision, host redraw, or write after last
  reset. Reconnect projected retained preferences and resumed delivery on the same proxy without
  respawning. Checked subject geometry, Document's render gate, and Document.Id's retained doc,
  persisted `controlled: false`, and `'ƒ'` hydration/writeback. Controlled hook vs. controller-args
  handoff was checked in source, not mounted. Repo and Document checked theme separately from redraw.
- Controls: completing the event lease before unsubscribing made both repo observers increment the
  revision once at last reset, with zero host redraws or writes. The same reversal for Document.Id
  incremented once at X→Y replacement and once at last reset, with no revision from a subsequent
  patch on X. Restored both orders; the probe passed 1 test / 3 steps. It was removed with its setup;
  only import-specifier ordering changed afterward.
- Retained: no test, registry, or fixture changes. Existing worker transport, CRDT event,
  Document/Document.Id, export and harness owner tests remain; their passes do not prove the new
  specimen wiring. Driver 9 suites / 93 steps; harness 3 suites / 99 steps. Frozen cached-only
  driver check and diff check passed. Scoped lint showed eight inherited React import/JSX findings;
  scoped format check showed only inherited named-import order in two specimen entries.

## MonacoEditor, YamlEditor.Footer, and Notes attachment proof

The six specimen/debug files move preference projection into one factory-local shared effect per
live generation. Each host owns separate theme and redraw effects. No editor, repo, React,
registry, fixture, or shared owner changed. MonacoEditor still observes YAML paths via
`onMounted` and the editor's `e.dispose$`; the path and editor ref remain transient. Footer still
uses the same repo for its sync footer and optional subject binding. Notes still awaits its
factory and renders the same suite-local `Root`.

The temporary `code/sys.driver/driver-monaco/.tmp/-monaco-attachments.migration.test.tsx` loaded
all three lazy `Specs` entries with isolated storage and two public harness controllers. It counted
`store.change` calls before deduplication and redraw events separately from harness paint state.
No projection ran before the first attach; repeat init and a second host did not multiply the
writer. A debug change gave `[1, 1, 1]` (writes, A redraws, B redraws), `[1, 0, 1]` after resetting
A, and `[0, 0, 0]` after resetting B. Reconnect projected the retained signals once. A non-theme
knob left custom subject paint alone; a theme change repainted it. The probe checked all three
subject layouts, the editor render gate and stored `autoFocus: false`, Footer's stored nested false
values and repo handoff, and Notes' resolved setup, word-wrap projection, and stable Root.
The Footer factory used a real in-memory repo with no network adapters via a test-only constructor
substitution; the subject and sync footer received the same instance.

The registered editor's real specimen `onMounted` callback was exercised with `MonacoFake`, real
YAML path observation, and a controlled editor `dispose$`. Caret changes delivered `foo`, then
`bar` after harness A reset while the editor lifetime was still open. The next move (`baz`) was
silent after editor disposal. Neither path nor editor updates triggered projection. Omitting
`e.dispose$` made `baz` arrive after disposal; coupling Notes theme to its broad redraw effect
overwrote custom paint on a debug change. Both mutations were restored and the final probe passed
1 test / 3 steps. No React mount/unmount, native Monaco/browser paint, or live sync was exercised by
the probe; the paint observations were harness state, not pixels.

The probe and exclusive setup were removed. No permanent test was added: YAML delivery/disposal
and harness lifecycle retain their owner tests; the specimen probe checked the composition those
owners cannot establish. Retained checks: driver 28 suites / 354 steps, harness 3 suites / 99
steps, frozen cached-only driver type check, and `git diff --check`. Scoped lint reported ten
inherited findings; scoped format reported only inherited import order in the three entries.

## Monaco browser guard and shared YAML cursor observer tests

The browser guard test keeps the mock DOM installed, temporarily clears the browser override,
checks the exact diagnostic, and restores the override. Removing the guard failed with no throw;
an unrelated render-phase error failed with a diagnostic mismatch.

Two YAML observers on one editor and bus produced `1 / 1 / 0 / 1` nonce-matched replies with both
observers, after the first release, after the last release, and after reopening. Bypassing the
shared registry produced two replies with both observers; omitting the release produced one reply
after the last release.

The caret test leaves subscriptions connected across explicit observer disposal. Both observers
received `body`, only the survivor received `footer`, and the reopened observer received `title`
after a new move. Three independent stream faults failed those assertions respectively: the
retired observer received `footer`, the survivor missed `footer`, or the reopened observer missed
`title`. Both ping tests stayed green under every stream fault. Consumer completion is checked
separately; these observations do not establish native Monaco listener removal.

All seven controls were restored. The Monaco driver passed 28 suites / 352 steps with frozen,
cached-only leak tracing. The frozen type check, scoped lint and format checks, and diff check
passed. Only the two owner test files changed; no fixture or production change was retained.
After the YAML test readability refactor, the final tree passed 28 tests / 350 steps with leak
tracing, plus type, scoped lint and format, and diff checks. The two owner test files landed in
`86ece3ee4`.

## Monaco Prompt attachment and Escape proof

The temporary registered-suite probe loaded `driver.monaco: m.Prompt` through `Specs` and ran
its actual init on two independent harness controllers. It mounted the registered subject and
footer React elements, including the real Monaco wrapper and Prompt binding, in HappyDOM with a
fake Monaco implementation supplied through the loader. The DOM shells reproduced the existing
DevHarness marker; this did not mount the full harness shell or verify native Monaco or paint.

- Before init, neither the preference projection nor Escape subscription ran. Two hosts and repeat
  init shared one projection and one Escape subscription. A non-theme preference update projected
  once, redrew each host once, and did not repaint a custom host background. After first reset, a
  theme change projected once and updated only the survivor's redraw and paint. The last reset
  disposed the shared subscription and stopped projection; reconnect installed one new subscription
  and projected retained preferences.
- Dispatched Escape events verified zero, one, and two eligible footers, focus in either host and
  outside both, repeat init, same-host replacement followed by late cleanup, reset while mounted,
  unmount, last detach, and reconnect. Each handled event requested one focus and prevented default;
  with no target the original element kept focus and default was not prevented. After first reset,
  the retired footer still reacted to a model edit while Escape focused the survivor. The subject
  kept fill-x/grid with 100px margin and requested autofocus; footer padding and insets remained.
- Three independent faults failed the expected Escape assertions: choosing the first of two footers
  ignored focus, skipping attachment cleanup let the reset host handle Escape, and unguarded
  unmount cleared a replacement editor. All three faults were reverted; the restored probe passed
  one test / one step and was removed.

No new permanent test family or fixture was retained. The probe established Prompt composition;
DevHarness attachment and keyboard mechanisms and Prompt binding behavior remain tested at their
owners. The retained tree passed Monaco 28 tests / 350 steps, DevHarness 3 tests / 99 steps, a
frozen Monaco type check, scoped format, and diff checks. Scoped lint reported five inherited
findings, including `require-await` on the preserved async factory.

## Monaco CRDT binding and YamlEditor observer proof

A temporary offline probe loaded both registered suites, each with two DevHarness controllers,
repeat init, addressed resets, last detach, and reconnect. It counted preference projection before
store deduplication, host redraws, and host background changes separately. Neither suite projected
before init; reconnect projected the retained values, including nested YAML editor/footer options.

The mounted CRDT subject used a fake Monaco model and real in-memory Automerge documents. Changing
source path rebound the model. Edits to the old document or old path did not update its text. The
specimen logger observed the whole selected document, not just the bound path. After last detach,
the mounted binding still delivered a current-path edit; after React unmount it did not. For YAML,
the probe mounted the production controller with registered renderer props, switched source path and
document, and observed parsed output on the current document while the detached specimen was silent.
This was not a native Monaco mount, a full YAML view, a browser paint test, or a sync-server run.

Omitting the CRDT bus unsubscribe produced two extra logs after last detach. Removing the YAML
observer's per-run lifetime produced a stale-document log after replacement. Both faults were
reverted; the unchanged probe passed one test / two steps with leak tracing and was removed. No
permanent specimen test or fixture was added. The retained Monaco suite passed (378 JUnit cases,
zero failures or errors), as did DevHarness attachment/admission/retirement (3 tests / 99 steps),
frozen Monaco type check, four-file format, and diff checks. Scoped lint reports 15 diagnostics on
unchanged code.

### Two mounted editors and the surviving binding

The retained `driver-monaco/src/-test/-spec.editor-survivor.test.tsx` mounts each registered
subject twice against the same suite and an offline Automerge document. Each real React wrapper
gets a distinct fake Monaco model. Both models load the selected field, append distinguishable
text, and receive each other's changes. After either harness resets and its view unmounts, the
survivor can still change the field and receive an external document edit. Sharing only the editor
signal again made all four steps fail: the first model stayed empty while the second held `seed`.
Both faults were reverted. A separate temporary delivery check sent a folding event on the first
CRDT host's bus: its hidden-area output changed and the peer's did not. This checks specimen event
routing, not native folding commands, paint, network sync, or physical editor disposal.

The restored regression passed (1 test / 4 steps); the full leak-traced Monaco suite passed
(29 tests / 354 steps), as did focused DevHarness (3 / 99), frozen type check, six-file format,
and diff checks. Twelve scoped lint diagnostics remain in previously existing specimen code.

## Monaco Sample attachment and retained layout callback proof

Sample's factory now owns one preference projection while any attachment is live. Each init owns
its own theme paint, layout/redraw effect, and callback guard. The document observer stays with
React; `useEffectEvent` lets the mounted observer call the latest attachment without restarting
on callback replacement. The existing repo, shared Sample signals, storage key, and footer command
are unchanged. The change does not claim independent Sample editor signal ownership across hosts.

The temporary `.tmp/-sample-attachments.migration.test.tsx` loaded `driver.monaco: Sample` from
`Specs` and ran it on two real DevHarness controllers, with isolated storage and real in-memory
Automerge (no network adapters). It counted preference projection attempts before deduplication,
background writes, redraw requests, and debug width calls separately. It checked no pre-init
projection, one writer through repeat init and the second attach, host-local reset, detached
silence, and one projection of retained values on reconnect. Width remained 390 or 0 from the
document; fill margin remained 100 or 0 from the control signal.

The probe captured the actual rendered Sample element and callback. An independent React root
kept that Sample and its fake Monaco model mounted across the controller reset. The retained
callback made no writes after repeat init, reset, or reconnect. After reconnect, rendering the
replacement callback into the same React root let a patch on the same document resize the host.
This was not a full Harness.UI mount, native Monaco, browser paint, or sync-server proof.

The original code projected once before init (expected zero). Removing only the callback guard
then produced one stale width call after repeat init. Keeping that guard but restoring the
captured React prop timed out waiting for the replacement callback to resize the mounted Sample.
Both controls were restored; the final probe passed 1 test / 1 step with offline leak tracing.

Removed the migration probe and exclusive setup. No specimen test or fixture was retained: the
proof covers this Sample composition, while the existing DevHarness owner suites retain the
lifetime contract. This deliberately gives up ongoing Sample-specific wiring coverage. After
removal, the offline Monaco suite passed 29 tests / 363 steps (socket-dependent Vite server test
excluded), and DevHarness attachment/admission/retirement passed 3 tests / 99 steps, with leak
tracing. Frozen type check, three-file format check, and diff checks passed. Scoped lint reports
five inherited findings in Sample's debug specimen. No staging or commit was performed.

### Same-document handoff correction

Independent review of the three-file candidate against `fc59bd8d5` identified a missed notification:
attachment B can sample layout and retire A before B's renderer result commits. A document patch
in that interval reaches A's now-inert callback, and merely installing B does not replay it. The
review derived the sequence from the real harness path; its executed owner suites did not cover it.

Accepted at the React boundary: reconcile from the latest document once when the renderer supplies
a new `onRequestRedraw`, using a layout effect keyed to that callback. Keep the retirement guard,
React-owned subscription, and `useEffectEvent` dispatch unchanged. Do not key or remount the editor.

Retain one regression in `code/sys.driver/driver-monaco/src/-sample/-.test.ts`, replacing its empty
suite. The registered suite runs twice on a real controller. A controlled React root holds the
first Sample mounted while the patch stream delivers the sole visibility edit, then commits the
replacement renderer result. It verifies an inert retired callback, the same mounted editor, and
hidden debug geometry after commit without a second edit. No default width, theme, footer, or
storage-matrix assertions are retained. Removing the guard hid the panel before commit; removing
only reconciliation left it visible after commit. Both controls were restored. This proves the
handoff at the controller/React boundary with an offline repo and fake Monaco, not browser paint
or automatic Harness.UI scheduling.

Final checks: 29 Monaco tests / 364 steps (socket-dependent Vite test excluded), 3 DevHarness tests
/ 99 steps, both offline with leak tracing; Monaco type check, four-file formatting, differential
whitespace check, and lint on the two correction files passed. No new fixture, staging, or commit.

## ProseMirror — TextEditor and TextPanel attachment proof

Each registered specimen projects preferences once per shared attachment generation. TextEditor
owns a separate selected-document effect using its per-run lifetime; preference edits do not
restart it. Each attached host applies its own theme and redraw. TextEditor still uses `fill` when
scrolling and `fill-x` with margin 100 otherwise; TextPanel keeps its fixed 350 × 200 grid. No
change to DocumentId controls, React editor binding, repository construction, or network settings.

A temporary package BDD probe ran both registered suites on two real harness controllers with
isolated storage and an offline Automerge repo. It counted projection attempts separately from
storage writes, host redraws, and theme applications. Before init, only storage defaults were
seeded. Repeat init and a second host left one shared writer and one redraw/theme application per
active host on a preference change. Loading TextEditor in one TextPanel host left the other
panel active and at its fixed size. Subject renderer results carried the expected props after the
handoff and both TextEditor size branches were exercised. Replacing the selected document stopped
redraws from the old one; one current patch reached both attached hosts, then only the survivor
after an addressed reset. Last detach stopped the shared observer and preference projection.
Reconnect resumed the current observer and used the retained document and preferences. The probe
exercised controller state and renderer output, not mounted ProseMirror, browser paint, or sync.

Three independent fault controls failed: starting the panel writer in the factory produced one
pre-init projection attempt; moving the panel redraw outside its attachment produced two redraws
after repeat init where one was expected; omitting the document effect's run lifetime let an old
patch redraw both hosts. All faults were reverted and the probe passed 1 test / 1 step with offline
leak tracing. Removed the probe and its exclusive fixture; its geometry, counts, and renderer-prop
checks are migration evidence, not permanent coverage. Existing DevHarness suites retain the
attachment contract, not the ProseMirror-specific wiring.

Retained-tree checks: ProseMirror 2 tests / 2 steps and DevHarness attachment/admission/retirement
3 tests / 101 steps, offline with leak tracing. Frozen package type check, five-file format check,
and diff check passed. Scoped lint reports six inherited findings in the debug specimens.

Blind review caught a native stack dependency. With `DisposableStack` absent, the registered panel
→ editor handoff failed before editor registration. After switching to `Dispose.stack()`, the same
offline probe registered the editor and observed one redraw on a patch, none after reset. Temporary
probe removed; no Safari paint claim or independent re-review of the correction.

## Automerge and Monaco browser disposal compatibility

Eight acquisitions now use `Dispose.stack()`. Setup rolls back synchronously; event subscriptions
unsubscribe before source completion. Prompt releases the same keyboard lease explicitly. Repo
and React binding ownership are unchanged.

Before rollback was centralized, registered-suite probes passed with both native constructors unavailable (Automerge 1/6, Monaco
1/4). Faults caught a native-constructor dependency, an extra revision from reversed debounce
cleanup, preference writes after failed acquisition, and an undisposed Escape lease. Faults
restored and probes removed. This was offline harness proof, not a Safari or browser-worker run.

Frozen package checks, format and diff checks passed. Monaco offline 29/364, Automerge 8/89
passing with six socket cases blocked by `--deny-net`, DevHarness 3/101, Dispose stack 1/5.
Scoped lint reports 27 inherited findings; no independent review on record.

The refactor moved rollback to `Dispose.stack(setup)`; all eight callers register cleanups with
`defer`. One owner regression covers simultaneous setup and cleanup failure. Final owner and Monaco
survivor suites passed (1/6 each), both drivers type-checked, and all ten source/test files passed
format checks. The removed probes were not rerun against this refactor.

## Stripe PaymentElement attachment proof

The factory hydrates preferences once and projects them while at least one host is attached.
Theme and redraw belong to each host; the factory-local Root and React's session request and
abort logic are unchanged. The 360-wide grid, pie layer, controls, and stored `loadSession: false`
are preserved.

A temporary BDD probe took the registered specimen through two real harness controllers and
mounted the subject renderer in React under a mock DOM. Saved `false` made no request; enabling
started one pending fake POST. Theme and debug redraws and repeat init kept the same mounted
subject and pending request. Disabling aborted it. Reset retired the first host's effects without
aborting its still-mounted request; the survivor still painted, redrew, and persisted. Last detach
stopped persistence, React unmount aborted the second request, and reconnect projected the retained
edit. No Stripe credentials or provider traffic were used.

The baseline redrew twice after repeat init. Moving theme back outside the attachment leaked two
redraws after reset; moving persistence outside leaked a storage write after last detach. Both
faults were restored and the probe passed (1 test / 1 step). The probe and its temporary non-Vite
environment fallback were removed. Harness owner tests retain lifecycle mechanism coverage; the
Stripe bundle tests retain source and dist safety checks, not specimen wiring.

Final tree: frozen Stripe type check, fixture-URL build, Stripe UI and bundle tests (3 tests /
4 steps), and harness attachment/admission/retirement tests (3 tests / 101 steps) passed. Format
and diff checks passed; scoped lint reports five inherited findings. No dist browser launch or
live Stripe mount was attempted: the browser SDK can load Stripe.js on import independently of
the session request.

## Operational recovery

The retained example was:
`/var/folders/7n/9zpvp0kn44b4stg0zt55j8jr0000gp/T/workspace-1d744b7a51faa451/code/example`. Its
normal `deno task serve --port=1237` exposed `http://localhost:1237/?styles`. After the reporting
repair, its check/build and older completion/count smoke test passed, emitting
`dist/pkg/-entry.BJ_cc6xW.js`. That smoke test is weaker than the permanent full-record assertions;
the retained example was not refreshed for the later comment/type-only accumulator refinement.
Current temp-root existence and server state are not asserted by this historical receipt.

The copy tool initially denied the retained destination. After Pi-Driver DSL consultation, explicit
human approval, and restart, the active profile
`/Users/phil/code/org.sys/sys/-config/@sys.driver-pi/canon.yaml` granted shared sandbox write access
to that example's `src/-test/styles.browser` directory only. It was not a copy-only capability.
Review/remove this temporary grant separately with approval and reload; no profile change is part of
notes cleanup. Deletion of three superseded temporary roots was previously denied and human cleanup
was not confirmed; do not bypass the tool or delete the retained example by inference.

Recovery bytes remain outside commit scope:

- `.tmp/scoped-style-notes-cleanup.before-plan.md` and
  `.tmp/scoped-style-notes-cleanup.before-evidence.md`: full pre-compaction notes.
- `.tmp/scoped-style-adjudication.before-*` and `.tmp/scoped-style-final-assign.before-*`:
  adjudication and final helper/bundle baselines.
- `.tmp/scoped-style-closure.before-*`, `.tmp/scoped-style-closure.prefmt-*`,
  `.tmp/scoped-style-generated-route.before-*`, `.tmp/scoped-style-browser.before-*`,
  `.tmp/scoped-style-candidate.before-bounded-suite.json`, `.tmp/scoped-style-draft.*`, and
  `.tmp/scoped-style-prefmt.*`: earlier source, fixture, bundle, and formatting recovery.

Do not treat recovery artifacts as current tests or delete them as incidental cleanup. Reconstruct
runtime facts from source and fresh bounded checks when needed; this compaction ran no source tests,
builds, generators, or servers and performed no Git mutation.
