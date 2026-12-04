@sys.tmpl
template-file-update-flow.plan.md
- [x] [existing-facade-tidy.plan.md](../@sys/existing-facade-tidy.plan.md)
- [x] e9771bf53 refactor(tmpl-engine): separate file update orchestration from line editing
- [x] GATE Resolve whether the JSON snapshot fix requires the archived plan’s completion or its landed JSON behavior

## Design decision

`File.update` and `File.updateJson` share a destination, not an algorithm. A line callback queues synchronous edits against original spans; a JSON callback mutates a clone and may be awaited. The reader of `updatePath` should see when the file is read, what can fail, and exactly when bytes are written without having to understand edit labeling. Do not build a generic update pipeline.

The archived prerequisite is recoverable at `2a88f29be`, before its removal at `e89213d8e`. The refactor preserved the public API. The breaking response change is a separate work unit, recorded in the handoff below.

**Prerequisite recheck at `e9771bf53`.** The selected contracts fit their readers: Fetch verifies the received body before decoding, Hash uses explicit text or a byte range, and JSON persistence rejects unsupported data instead of substituting diagnostics. The focused Fetch checksum (6 steps), Hash byte/digest (32), std JSON (22), and template file-update baseline (27) suites passed, as did the template-engine type check. Only JSON is on the `updateJson` path; neither in-tree template caller consumes its result. After this recheck, Phil Cockfield explicitly accepted all three landed contracts for the template follow-up. This is a present decision: `95b6a1e42` records the original gate as checked, but the archived snapshot does not identify its resolver.

## Refactor: file update orchestration

1. Keep `m.file/mod.ts` as the frozen `File` facade and `m.file/t.ts` as the public contract. Move `updateJson` with its error semantics intact into sibling `u.updateJson.ts`; import it directly in `mod.ts`. Preserve `update`'s single/array return typing, input-order results, and concurrent `Promise.all` dispatch. Do not change types to avoid a local inference limitation.
2. Keep `updatePath` in `u.update.ts` as the filesystem operation: guard and read → call `TextUpdate.lines` → project changes → write only if changed → report. Extract one private line adapter in that file, such as `visitLine(path, line, modify)`. Select a visitor only when there is a modifier; the lower owner avoids allocating its original-lines snapshot when no visitor exists. Inside the adapter, keep one per-visit edit list and one local `record(op, edit)` that forwards invalid edits unchanged and labels valid ones. The callback's three methods should each state which lower edit they record. Preserve default insert-before and explicit insert-after. Do not split each method into a helper.
3. Keep `toTmplChange` beside the adapter that writes its labels. Preserve the reported operation and original index, even when the lower textual operation looks different. Keep filtering the lower `normalize` change without losing `changed` or suppressing its write. Use plain branches where they make the fallback easier to read; leave clear ternaries alone. Keep text and JSON failure constructors distinct: one returns `changes`, the other returns `data`. Do not add a `wrangle` module or a generalized error/result builder to deduplicate two guards.

## What could go wrong

- `TextUpdate.lines` owns iteration, ranges, edit order, overlap handling, newline normalization, and the frozen original `lines` array. Do not reimplement these or revisit inserted text. `file.lines` must expose the same original array, not a copy or the edited text. Check getter semantics before replacing them with writable fields: callers can mutate an object at runtime even if the TypeScript property is readonly. No new freeze policy is needed for this refactor.
- A successful text result currently spreads the lower result; narrowing it to the declared type by constructing a new literal could drop observable fields. On failure, preserve `changed: false` and the existing distinction between invalid edits (no write) and failed writes (retain attempted changes and text). A thrown callback is not a returned edit error. Do not add a catch around the whole operation.
- JSON must still parse the one retained input text, distinguish JSON from JSONC, await the modifier, keep the original separate from the clone, and write exactly the reported two-space/one-LF output. Preserve existing read/parse/write error results and callback/encoding rejections. Do not conflate JSON's one final LF with the text owner's ensure-EOF policy, which does not strip existing blank lines.
- Leave `f.data ?? ''` on the line path and placeholder JSON data on failure unchanged during the refactor. The transferred fix addresses only the JSON placeholder. No changes to filesystem preflight or concurrency, locking, CAS, or edits to `@sys/text`.

## Refactor: proof and stop condition

From `code/sys/tmpl-engine`, run `deno task test --cached-only --frozen --no-prompt --trace-leaks ./src/m.file/-.test.ts` before and after. Use the existing insert/modify order, original-lines, no-revisit, delete, missing-path, JSONC and exact-file-text tests. Add only discriminating gaps, before refactoring:

- CRLF input without a final newline and no modifier → LF output on disk, `changed: true`, `changes: []`; a second run succeeds without error and reports `changed: false`. An error also reports `changed: false`.
- An invalid multiline edit after an otherwise valid queued edit → failure, unchanged original file, and no reported applied changes.
- Replacing a nonempty line with empty text → reported operation is `modify`, not `delete`, at its original index. For multi-path input, assert returned results in input order using distinguishable file contents, rather than assuming callback scheduling order.

Run the module's declared `deno task check`, targeted read-only formatting and lint checks, and `git diff --check`. Reinspect the complete diff. Stop when both file updates are readable top to bottom and the runtime evidence is unchanged; do not keep extracting for symmetry. If a test exposes a baseline behavior inconsistent with the intended contract, report it separately before changing behavior.

## Handoff: JSON snapshots

Phil Cockfield authorized transferring `fix(tmpl-engine)!: omit JSON update snapshots when parsing never succeeded` and its tests to a separate work unit in this conversation under the procedure in `sys.canon` commit `0a7385b`. It is no longer a commit in this plan. The old prerequisite was completion of the entire archived plan; the transferred fix depends only on the landed JSON behavior. `u.updateJson.ts` parses the retained input, clones the parsed value, serializes with the strict writer from `ce9f6b3e3`, then attempts the write. Neither Hash nor Fetch participates. The scope decision resolves this plan’s transfer gate, not the archived review’s missing provenance.

The separate fix landed at `f98572eb8`. The type-checked template-engine suite passed 68 steps on the landed code, including the snapshot and write-failure regressions; scoped format, lint, and `git diff --check` passed.

**Landed contract:**

`File.updateJson<T>` cannot return a `T` for a file it never parsed. On preflight, read, empty-input or parse failure, omit `data` instead of constructing `{}` as `T`. On success, keep `data.before` and `data.after` required. On a returned write failure, keep both real snapshots and the attempted output text; `changed` stays false and `error` identifies the failure. Preserve callback and encoding rejections. Do not add schema validation or change text updates.

The exported response type and runtime changed together. Tests distinguish missing, empty, and malformed input from a valid `{}` and from a forced post-parse write failure. The type assertions show that success guarantees snapshots but unchecked access does not. Neither in-tree caller consumes the return value.
