@sys.tmpl
workspace-authority-discovery.plan.md
- [x] e3bf39e86 perf(tmpl): bound local workspace authority discovery to authored inputs

## Goal

Reduce the first-use cost of `LocalRepoAuthorities.rewrite` without weakening the default
`@sys/tmpl` test run. A generated repo must still resolve exact npm subpaths used by local
workspace code. A file must not become a source of mappings merely because a tool installed or
cached it beneath a workspace member. Conversely, a package export is an input even if its path
looks like build output.
The change belongs in `code/-tmpl/src/m.testing/u.authorities.workspace.ts`, not in `Fs.glob`.

## Evidence so far

Two local full runs on Deno 2.9.8 passed (31 tests, 144 steps): 7m31s and 8m04s wall time.
The checkout advanced between runs; these are observations, not a controlled before/after pair.
In the JUnit run, the four most expensive suites were:

| Suite | Seconds |
| --- | ---: |
| `-m.mod.ui.styles.generated.test.ts` | 138.9 |
| `-m.mod.ui.dev.test.ts` | 112.6 |
| `-m.LocalRepoFixture.pkg.test.ts` | 104.2 |
| `-repo.integration.test.ts` | 100.1 |

In a same-process repeat, the generated-repo CI case took 86.821s then 1.544s. Both iterations
created a fresh repo and ran real CI. All four suites use the authority builder, whose module-local
cache is keyed by workspace root. On a miss it recursively globs each `@sys/*` package and reads
matched files for bare imports. The repeat establishes a first-use penalty, **not** its attribution
to the scanner or a promised saving.

## Measure before pruning

- Record revision, relevant worktree state and Deno version. Compare on the same machine with the
  same workspace inputs, dependency/cache conditions and no competing workspace jobs. Use a fresh
  test process for each first-use measurement; fresh process does not mean cold filesystem cache.
- After module initialization, time the first `loadWorkspaceAuthorities(fixedRoot)` call. Within
  that interval, sum the time spent in `findBareImports` so manifest loading and export projection
  are not charged to scanning. Count files matched and read by member and directory. In the real
  scenario, time generation/prep and child CI separately. A second call is a cache-hit control only.
- Establish baseline variation across fresh processes. If the scan is cheap, or most of its cost
  belongs to required inputs, report the result and stop **without a pruning commit**. If a
  candidate earns a trial, alternate baseline and candidate misses under equivalent conditions;
  do not keep a change whose saving is within baseline variation. Retain results, not profiling code.

## Change and proof

**Choose exclusions by ownership.** Vite's `wrangle.cacheDir` assigns `node_modules/.vite` to the
optimizer; it is a candidate, not an assumed bottleneck. Keep authored inputs such as
`code/-tmpl/-templates/tmpl.pkg/src/-test/entry.tsx`, which imports `react-dom/client` outside the
member's `src/`. Do not blanket-skip `dist`: a member can export `./dist/mod.js`, making that
entry's imports relevant. Leave ambiguous trees in. Compare the real workspace mappings before and
after; account for each lost key by its supplying files.

**Prove the written mapping.** In `src/m.testing/-test/-m.LocalRepoAuthorities.test.ts` (relative to
`code/-tmpl`), give `rewrite` an explicit fresh `workspaceRoot` with a registered `@sys/probe`
member, a separate fresh target, empty import maps and a declared `probe-dep` at `1.2.3`. Put
`probe-dep/kept` only in an authored script outside `src/` and `probe-dep/artifact` only in the
candidate tree. Read back the target's `imports.json`: `probe-dep/kept` must map to
`npm:probe-dep@1.2.3/kept` and `probe-dep/artifact` must be absent. Establish red first: the old scan emits both. As a control,
remove the authored import in a fresh workspace and target; `kept` must disappear. Reusing the
workspace can hit the promise cache; reusing the target can preserve a previous mapping.

**Prove the traversal separately.** Match the candidate directory itself under the member's
absolute root. At the directory-open boundary, use a temporary observation on the isolated fixture:
the baseline opens the candidate, the trial opens nothing at or beneath it, and both open the
authored sibling. Fewer glob results or `Fs.readText` calls alone cannot distinguish pruning from
a post-walk filter. Keep the policy in `findBareImports`; do not change `Fs.glob` or cache lifetime.

**Retain integration signal.** Keep the shipped Dev mapping assertion before localization and the
compiler check of both generated debug roots after it. Keep generated scoped-style runtime and
package checks, poisoned-version restoration with disk readback, foo's direct `help:bundle` and
`check`, bar's cross-package test and real root CI. Restoring `react-icons/vsc` proves restoration,
not scanner discovery: the workspace import map already supplies it. Remove temporary probes before
the final standard run.

From `code/-tmpl`, use `time deno task test` for wall time and
`deno task test --reporter=junit --quiet` for suite ranking. Compare top-level suite durations;
parent times already include their steps. Success is a reproducible reduction in first-use work
and time with the source-boundary regression and the full suite passing.

## Stop after re-ranking

Report first-use timings, traversal counts, the new suite ranking and remaining cost. Do not remove
or demote tests. Repo prep writes a graph snapshot before foo/bar exist; the package initializer
registers them without refreshing it, and the workspace runner prefers the snapshot. Even for a
selected package, the generated check/test wrappers print a failed result without translating it
into a nonzero exit. Any future redundancy claim needs a separate experiment: observe the named
package selected, deliberately fail its task, and observe root CI exit nonzero for that failure.
Fixing graph freshness or exit propagation is outside this item. So are shared mutable fixtures,
persistent caches, parallel scans and making end-to-end tests opt-in.

## Verification evidence

Local baseline `920b59cf9`, Deno 2.9.8 on Apple Silicon. Alternating fresh test processes used the
same checkout and cache tree, with temporary instrumentation on both sides. Timings below exclude
test-process initialization.

| First-use measure | Unpruned | Pruned |
| --- | ---: | ---: |
| Authority load, two runs | 114.884s / 114.857s | 1.934s / 1.931s |
| Within that load: import scan | 114.864s / 114.838s | 1.915s / 1.912s |
| Directory opens per load | 221,050 | 3,474 |
| Matched files successfully read per load | 309,092 | 8,753 |

Most matches were in member-root scratch trees: 197,298 under driver-pi `.tmp`, 61,807 under
sys.tools `.tmp`, and 6,768 under tmpl-engine `.tmp`. Driver-pi's `.pi/@sys/tmp` added 29,176;
its seven `.pi/@sys/extensions` matches were retained. Driver-vite member-root `node_modules`
contributed another 4,935 matches. The 21 keys lost from the final workspace map came only from
sys.tools `.tmp` or driver-vite `node_modules`. The `react/jsx-runtime` discovery also disappeared,
but its mapping remained via the existing JSX alias.

In the separately timed fresh-repo CI case, generation/prep stayed at 34–35ms, localization fell
from 114.087s to 1.939s, and the real child CI took 2.137s / 1.657s. The regression went red on a
scratch-only mapping before pruning, then passed with authored script, extension and `dist` export
mappings intact. The directory probe confirmed zero opens at or below each excluded fixture root
and continued opens for the authored script and export directories. Probes were removed.

The full package task passed twice with 31 tests and 145 steps (67.058s pretty; 66.057s JUnit wall
time). The largest remaining JUnit suites were repo integration (13.436s, including 10.030s for
upgrade dry-run), generated scoped styles (11.818s), UI lifecycle (11.414s), composed package fixture
(11.230s), and UI debug controls (6.384s). The earlier full-run observations were on different
checkout states; hosted CI savings were not measured.
