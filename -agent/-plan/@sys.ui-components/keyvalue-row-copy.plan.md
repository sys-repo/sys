@sys.ui-components
keyvalue-row-copy.plan.md
- [x] 3c0adadc4 refactor(ui-components)!: make Buttons.Copy feedback opt-in and composable
- [x] 6a21e01fc feat(ui-components): expose Buttons.Copy.Glyph for composed controls
- [x] 54a043f77 feat(KeyValue): offer an opt-in Copy action on a row
- [x] 6339b5530 feat(KeyValue): activate row Copy by keyboard and preserve value alignment
- [x] 88600d77c fix(KeyValue): keep row Copy buttons out of the Tab order
- [x] 22090caf0 fix(KeyValue): repaint the Copy gutter when keyboard focus leaves
- [x] 724249762 fix(ui-components): show a standalone green tick when Copy succeeds
- [x] 35f7d8bb2 fix(Anchor): keep truncated link underlines visible in WebKit
- [x] 921371baa fix(Anchor): make enabled links consistently reachable by keyboard
- [x] 82a0f6f57 refactor(KeyValue)!: remove virtual key and value cursor lanes
- [x] b4f2bb2e2 fix(KeyValue): keep row navigation in step with focused controls
- [x] 77f81f118 refactor(ui-dom): share scoped active-element resolution
- [x] bafc597cb refactor(ui-dom): organize module tests into scoped suites
- [x] e790a4fd9 refactor(testing): extract shared browser-proof orchestration into @sys/testing/server
- [x] 40202a5dc refactor(testing): organize Browser modules and utilities
- [x] GATE Human approval to read Deno.args and set Deno.exitCode inside Process.main only
- [x] 374ced408 feat(process): connect task entry points to process arguments and exit status
- [x] 73fd855bb refactor(testing): simplify browser proof tasks with scoped scripts
- [x] 5273b1cf3 refactor(workspace): adopt Process.main across task entry points
- [x] 0fcc0dc44 test(KeyValue): demonstrate independent label and value focus on one cursor row

## Rows and controls

**The cursor says where I am. Focus says what I’m operating.**

In [Row Copy](../../../code/sys.ui/ui-components/src/ui.react/ui/KeyValue/-spec/-ui.RowCopy.tsx),
Tab onto `SAMPLE-001`. Document turns blue. The link keeps its own focus outline and underline.
Enter follows the link. Or press Esc to browse Document, then Copy to write the full URL.

Keep one host-controlled `cursor.current`. The existing KeyValue root owns row navigation. The
browser owns focus, Tab order and text selection. Focus reports location; it does not give the row
permission to act on a control’s keys.

### 1. Synchronize — first increment only

When focus enters eligible item content, ask the host to make that item current. Use the existing
path and `cursor:set` entry change. Report focus as the source and the host model as `previous`.
Never move focus or activate anything. Respect disabled, read-only, entry and navigation settings.

- **One owner.** Find the nearest KeyValue and its nearest item boundary before checking the path. A
  group extends the path. A nested KeyValue owns its content even if read-only or sharing a model.
  Never fall back to a parent through a missing, blank or duplicate ID.
- **One rule for content.** A label link, a value control, an addressable title and a full-value row
  (`k: ''` with Cancel and Save in `v`) follow the same rule. Moving between controls on the current
  item makes no new request and does not replay arrival.
- **Existing paint.** Keep root browsing unchanged. While a control has focus, show the existing
  blue fill only if its owning item is the adopted current item. On refusal or delay, leave focus
  alone and never light up an unrelated row. No new outline, focus target or selection state.
- **Actions stay independent.** The Copy gutter is a row action, not item content. Even when touch
  focuses its button, copy once without retargeting. Only the focused root handles row shortcuts:
  Copy, Switches Space and Option+Enter insertion. Preserve host entry and native selection.

**Prove this before adding key handling.** Tab to the link and back. Check actual focus, the host’s
request and adoption, and settled paint separately. Compare controls in one row, a nested table
versus a group, refusal, redraw and blur. Contrast Copy on a different row with focusing its link.
Option+Enter must not insert from a focused `tabIndex={-1}` descendant; it still inserts once from
its browsing root. Keep ordinary rows, activation and reorder working. Update the KeyValue guide.

### 2. Relinquish — Esc

An unclaimed Esc returns focus to the existing root only when the control’s own item is current.
Keep the row blue without a new request, activation or flash. The next Esc uses the existing cursor
exit: ascend one group or clear the top-level row. Yield when nothing remains to exit.

**Prove:** link → Esc → Copy writes the URL once. A popup can dismiss first. One press never exits
two levels. Refused adoption must not return the user to an unrelated row.

### 3. Tab from the browsed row

**Tab starts where I am.** With the table focused, start at the first eligible control in the
current item, including its label. If there is none, continue forward in document order, even out of
KeyValue. Use the adopted location, not the last control visited. Once on a control, Tab and
Shift+Tab follow the document. Respect caller tab indices and skip row Copy.

**Prove in Links:** Alpha → A, Bravo → C1, Charlie → C1, Delta → E, Echo → E. In particular, C2 →
Esc → Tab returns to C1, then Tab reaches C2 and E. A final plain row leads outside the table.
Verify reverse traversal, too. With no local current item, leave traversal unchanged.

**Observed before this change:** browsing Charlie or Delta then pressing Tab reaches A. Changing
`cursor.current` alone cannot position the browser’s Tab starting point. Keep one browsing root;
leave forward Tab native and do not add row stops. Prove this separately from arrow handoff.

### 4. Continue — ↑ and ↓

The control gets first refusal. Respect explicit claims and native behaviour: an unprevented Down
can still step a number input. When a plain arrow is available, continue from the control’s owning
row to its sibling. Without a destination, leave focus and native scrolling alone.

**Prove:** link → ↓ → ↑ keeps browsing. Compare a button or switch with an editor and a control that
claims its arrows. Preserve activation, modifiers and composition. If Alpha is current and Charlie
has focus, ↓ requests Delta with the real host model as `previous`. Resume browsing only on
acceptance while the origin is still valid. A delayed response must never reclaim focus.

### 5. Shift+Tab from the browsed row

Treat the start of the current item as the boundary in both directions. From the focused browsing
root only, plain Shift+Tab goes to the last eligible control **before** the item. Cancel the key
only when focus moves. With no earlier stop or no local current item, leave the browser free to
exit. Do not remember the last control or change traversal from a control.

**Prove in Links:** C1 → Tab → C2 → ↓ → Delta → Shift+Tab → C2. Arrive at Delta another way and get
the same result. Echo → C2, Charlie and Bravo → A, Alpha → outside. Forward Tab still goes from
Delta to E. Skip hidden, disabled, inert and opted-out controls, nested tables and row Copy.

### Boundary cases

- Preserve string IDs through focus entry and arrow navigation, including `0`, `123`, `/` and `~`.
- Shift+Tab through a nested table must still lead outside when the host declined focus entry or the
  preceding row has no ID. Traversal through a child does not give it the parent cursor.
- Option+Enter enters **or** inserts. Only a fresh press from the focused browsing root can insert,
  even across shadow boundaries, a focus change during capture or a redraw before keyup.
- Clicking to place a caret in an editor, including `plaintext-only`, must not start a drag or
  return focus to the table.

### Comprehensive: two focus targets, one row

In [Comprehensive](../../../code/sys.ui/ui-components/src/ui.react/ui/KeyValue/-spec/-u.sample.items.tsx),
the `counter` label and spinbutton share `FocusStyle` but take focus independently. No KeyValue
change was needed. The [specimen test](../../../code/sys.ui/ui-components/src/ui.react/ui/KeyValue/-test/-ui.spec-lists.test.tsx)
focuses the label, checks that Tab is not canceled, then focuses the counter directly. The cursor
model stays the same. ↑ changes 42 to 43; Esc returns focus to the root on that row.

### Browser proof

Physical keyboard checks in Safari and Chrome confirmed Links traversal in static, projection and
reorder modes, including after a drag. Foxtrot kept its arrows. Shared cursor allowed reverse exit
without another Save. From Document, Esc then ⌘C wrote the full URL once in both browsers.
Screenshots also showed Tab from Reference leaving Medium, Shift+Tab returning to `SAMPLE-001` and
Esc resuming Document.

DOM tests covered nested reverse exit after declined entry or a missing ID, canceled Tab cleanup and
delayed adoption. They do not establish native focus order. Forced colours and assistive technology
announcements were not verified.

## Share scoped active-element resolution

KeyValue and EventsView use `Dom.activeElement` from `@sys/ui-dom` to read focus in the supplied
element’s own document or shadow root. Keyboard ownership, traversal, focus transfer and paint stay
with the components. DOM tests cover nested roots and detached trees. Chrome verified focus after
adopting a closed shadow tree from another realm and on forms whose named controls mask DOM members.

## Share browser-proof orchestration

Extract the common setup from the [HTTP](../../../code/sys/http/-scripts/task.httpcmd.browser.ts)
and [DOM](../../../code/sys.ui/ui-dom/scripts/task.browser.ts) tasks into `@sys/testing/server`.
Migrate both in the same change. Keep the fixture, assertions and explicit permission grants with
each consumer. Reuse `Browser.Executable.admit` and `Browser.load` rather than adding another
launcher.

**Prove:** run both `test:browser` tasks twice. Preserve the correlated HTTP echo and the native DOM
checks. Keep bundle preparation separate from Chrome execution, narrow grants where possible and
leave ordinary test permissions unchanged. Verify successful cleanup and retain failure evidence
without overwriting it.

## Organize Browser modules and utilities

Keep Browser’s public entry point as a re-export. Compose its frozen API from focused modules and
move Chrome, proof and Service Worker helpers under `u/`. Preserve the API, task permissions and
behavior. Run Testing’s checks and browser tasks, then both package browser proofs.

## Connect task entry points to the host process

Add `Process.main(run)` to `@sys/process`. Give `run` a fresh array of raw arguments. The task
owns argument validation and parsing. Await its result. A number sets the exit status; `void`
leaves it unchanged. Propagate throws and rejections unchanged. Never force termination.

**Native API decision:** workspace policy requires human approval for uncovered Deno APIs.
`Args.parse` takes supplied arguments and `Process.inherit` reports a child’s status. Neither reads
the host arguments or sets the host status. The human approved this gate explicitly (“you have
the gate permission on the gate.”) and gave GO for `Process.main` without options. Approval covers
only reading `Deno.args` and setting `Deno.exitCode` inside `Process.main`. Without approval,
stop and revisit the entry-point design.

`374ced408` also grouped the Process modules under `m/`, extracted `Signal` and removed the
`@sys/process/process` default export. Use the named `Process` export from either entry point.

**Verified locally:** `deno task check` and all three `deno task test` lanes passed in
`@sys/process` (26 suites, 162 steps). The final named-import identity check and `Process.main`
suite passed on a focused rerun. Real children preserved raw arguments across mutation,
completed async disposal before control returned, retained status 7 on `void`, reset it on `0`
and reported an uncaught failure. In-process tests confirmed throw and rejection identity.

## Simplify Testing’s browser proof tasks

Use `Process.main` in the Chrome launcher. Reject unexpected arguments there before any work.
Rename Testing’s `scripts/` to `-scripts/` and update its task and check paths. Keep the named
browser phases and permission presets visible in
[deno.json](../../../code/sys/testing/deno.json). Move the Chrome phase’s admission, environment
handoff and fixed test list into a small launcher. Admission stays in a no-run process; only the
admitted executable is granted to the proof child. Keep Testing’s own preflight, preparation and
postflight rather than routing this suite through `Browser.Proof.run`.

Point `test:browser:unit` at a scoped directory of individually discovered tests and keep
`--deny-run` in the task. Leave ordinary test lanes and the HTTP and DOM consumers alone.

**Prove:** compare discovered browser cases before and after; run Testing’s ordinary and browser
tasks. Verify phase order, failure stopping, evidence retention and cleanup. Verify the Chrome
child still cannot launch Deno and does not receive `CHROME_BIN`.

**Verified locally:** Testing’s check and ordinary tasks passed (31 tests, 290 steps; two steps
ignored). On macOS, directory discovery kept the original 6 browser suites and 46 steps in order
and added 3 launcher checks. Two complete runs passed all 3 Chrome suites and 16 steps and
removed the proof root. Between runs, an intentional Chrome test failure returned 1, skipped
postflight and retained the preflight record. The launcher tests checked the cleared environment
and exact exit codes; the real proof child could neither read `CHROME_BIN` nor launch Deno.

## Adopt Process.main across task entry points

Scan the whole repository for `Deno.args` and `Deno.exitCode`, including entry points outside
`-scripts/`. Start with the Driver-Pi and Vite suite routers. Use `Process.main(run)` where the
task accepts raw arguments and can return its exit code or leave the status unchanged. Keep
`import.meta.main` guards, argument validation, parsing and failure policy with the caller.

Review CLI launchers, templates, fixtures and permission probes by purpose. Leave intentional
runtime boundaries and generated output alone. Do not substitute an exit status for forced
termination, introduce dependency cycles or broaden startup imports or permissions to migrate a
caller. Group remaining native uses by reason and flag any behavior changes for separate work.

**Prove:** run each affected owner’s checks and targeted tasks. Compare argument forwarding,
rejection before side effects, exit codes, error propagation, cleanup and import safety. Rescan
and account for the remaining uses.

**Verified locally:** workspace check passed (56 ran, 0 failed; `@sample/r2`
has no check task and passed its focused tests). Rechecked the final Automerge, Driver-Deno and
Std changes with their owners. Exercised Pi/Vite forwarding, Pi process and release-launch
proofs, HTTP Chrome, CLI help, failure status, template generation and local staging. No remote
deployment or full workspace test run. Formatting and whitespace passed; the Tools root CLI
test retains its existing `require-await` findings.

Independent executable checks confirmed that restricted launchers reached their own argument
validators, Vite preserved an interrupted child’s status `130`, and Pi reported a fixed-port
refusal and released its listener on normal shutdown.

**Tools decision:** the upgrade advisory follows the supplied invocation and environment, not
unrelated host arguments. `toolMain` discards tool results so a numeric result cannot overwrite
an existing status. A direct child-process test of that combination remains optional coverage.

**Native uses retained after rescan:**

- Forced exits, Cell’s paired Node/Deno status, and status set before reporting, cleanup or
  return to a calling menu are not final callback results. Keep public parser defaults intact.
- Preserve narrow startup graphs (Vite dispatch, Pi ZIP and preview workers). Pi’s four CLI
  entries remain native: their isolated process proof cannot resolve the Process graph
  (`@std/jsonc`). Restored the original entries and fixture; the process proof passed again.
- Keep proof inputs and permission checks local to browser phases, workers and test fixtures.
  Leave generated programs, standalone repo templates, archives and the Process primitive alone.
- Separate follow-up: Driver-Deno’s `sample:create-app` calls `main()` before `HELP` is initialized.
  Do not change that failure path or run a live create as part of argument migration.

## Organize ui-dom module tests

Move the five remaining module-root `-.test.ts` files into each module’s own `-test/` directory.
Keep production code, browser proof and test permissions unchanged.

- `m.Events`: move to `-m.Events.test.ts`; one public export check does not need a split.
- `m.File`: split API and size checks (`-m.File.test.ts`), Blob and byte conversions
  (`-m.File.blob.test.ts`), and DOM File metadata and conversions (`-m.File.dom.test.ts`). Merge the
  two `toBlob` blocks, retaining the stronger empty-Blob assertion and the SharedArrayBuffer guard.
- `m.LocalStorage`: split the export check (`-m.LocalStorage.test.ts`), namespace and object
  projection (`-m.LocalStorage.ns.test.ts`), and immutable persistence and reset
  (`-m.LocalStorage.immutable.test.ts`). Keep DOM setup with each suite that exercises storage.
- `m.Url`: move to `-m.Url.test.ts`; keep the inherited API checks and the single browser binding
  surface together.
- `m.UserAgent`: split runtime export, navigator and cache checks (`-m.UserAgent.test.ts`) from pure
  parser and flag fixtures (`-u.parse.test.ts`).

**Prove:** compare discovered cases before and after the move. The five duplicate `toBlob` cases are
the only intentional reduction. Run targeted tests for the five modules, then the full `@sys/ui-dom`
test task, type checks, formatting and lint.

## Landed baseline

- **Copy:** the host supplies the name, payload, write and failure policy. One feedback owner per
  action. Row Copy stays out of Tab order even without an ID; standalone Copy remains tabbable. The
  host leaves 20px clear at the inline end. See the
  [Button guide](../../../code/sys.ui/ui-components/src/ui.react/ui/Button/README.md) and
  [KeyValue guide](../../../code/sys.ui/ui-components/src/ui.react/ui/KeyValue/README.md).
  `6339b5530` combined two planned changes:
  - `feat(KeyValue): activate the current row's Copy action with the platform shortcut`
  - `fix(KeyValue): keep row Copy outside the value column`
- **Anchor:** enabled links default to `tabIndex={0}` and respect caller overrides. Preserve native
  activation and the existing truncated-link underline and focus treatment.
- **Cursor:** paths identify items, not cells. Preserve group, divider, block and edge navigation.
  Saved cell targets cannot authorize actions.

**Prior proof only:** physical Safari, Scotty WebKit and Chromium traversal reached enabled Anchor
stops in both directions. WebKit gutter checks covered narrow layouts, densities, RTL and blur.
Physical Copy produced the full reference and URL; selecting `456` copied only the selection without
a row write. These checks do not prove the new focus interaction.

[EventsView](./event-view.plan.md#copy-all--optional-whole-set-action) owns Copy all, Passkey
adoption and the later composed-root proof. Keep consumer policy out of KeyValue.
