@sys.driver-pi
profile-yaml-path-semantics.plan.md
- [x] 9e98e9ee1 refactor(driver-pi): resolve profile-authored paths once before use
- [x] 6738f78fb fix(driver-pi): preserve exact filesystem grants in child permission arguments
- [x] 6c64d1d0a refactor(driver-pi): move aggregate test suites into a task script
- [x] 986039837 feat(process): run inherited commands in sequence
- [x] 7dbee3244 docs(driver-pi): audit existing profile paths before launcher upgrades
- [x] c0de429bd feat(driver-pi)!: expand home paths by default in profile YAML

## Intent

A profile author should be able to answer two separate questions: **where does this path point?**
and **what will Pi do with it?** One grammar answers the first. Only the field answers the second:
`sandbox.capability.read` grants read access, `sandbox.capability.write` grants write access, and
`sandbox.context.append` reads and bundles file contents during preview and again for the launch
prompt. It does not grant the child read access to the source. A grant alone does not append it.

All example path values below are illustrative, not defaults, requested grants, or edits to any
operator profile. The scope is the three path lists in Pi profile YAML, not YAML strings in general.

## Default path grammar

Plain strings work in all three lists. No feature flag, profile version, typed entry or per-launch
confirmation. The breaking change belongs to the launcher release, not the profile schema.

- Ordinary paths (`notes`, `./notes`, `../sibling`) resolve from the selected runtime root, not the
  YAML directory or nested invocation directory. Absolute paths keep their absolute target.
- Only an entire leading `~` component denotes home: `~/notes` names a child; the YAML string `"~"`
  names the whole launcher home. Unquoted YAML null is not a path. `./~/notes` explicitly names the
  literal `~` directory under the runtime root.
- `~alice/notes`, `$HOME/notes`, and `some/~/notes` remain literal path text. No shell, variable,
  user-account or glob expansion. Preserve other path text and existing validation. Do not introduce
  an unrelated empty-path policy change as part of the tilde upgrade.
- Look up launcher `HOME` once per resolution, only for a home spelling. Ignore child environment
  overrides and the wrapper's private child home. Missing, unreadable, empty or non-absolute home is
  an error, never a runtime-root fallback. Report the field, list index and reason. Preview and
  launch resolve independently.

## Implementation boundaries

1. **Separate authored paths from caller paths without changing semantics.** In
   `code/sys.driver/driver-pi/src/m.cli/m.profiles/u/`, `u.path.ts` owns the base rule.
   Before the refactor, `u.resolve.run.ts` resolved profile reads twice and mixed them with caller
   inputs on the extension route; `u.context.ts` resolved appended paths separately. Produce the three
   absolute lists once per profile resolution after schema validation, before OCR preflight, context
   loading, extension materialization or child launch. Keep invocation paths on their existing
   raw/extension routes. Preview and launch each resolve their own inputs. Preserve context order,
   deduplication and required-file errors. Do not add filesystem existence checks to grants. Prove
   the refactor on the old grammar: from a nested cwd, `~/notes` still names the literal under the
   runtime root in all three lists. Check the resolved launch inputs, extension roots and actual
   context bytes, not resolver call counts. Keep CLI selection and caller-supplied paths unchanged.
   This item does not change permission transport, audit profiles or expand home.
2. **Preserve grants at the Deno boundary.** `src/m.cli/u/u.args.ts:toScopedPermissionArgs` joins
   resolved lists with commas. Keep paths structured until serialization. Use an encoding verified
   for the supported Deno versions, or reject an unrepresentable grant before a successful preview
   or launch. Check the resolved path, not just the YAML text: the base can contain a comma. This is
   a separate transport fix. Include the derived `--allow-ffi` path when the runtime root contains a
   comma. Do not restrict context-only filenames that never enter these flags.
3. **Document a manual pre-upgrade audit** in `code/sys.driver/driver-pi/docs/runtime.md`.
   The operator identifies concrete uses and compares the three authored path lists without
   opening targets or starting Pi. No executable checker, parser change or new permission.
4. **Make home syntax the default in Pi.** Reuse filesystem primitives through the local barrel; do
   not change permissive `Fs.Tilde.expand` or Deploy's base rules. Pi owns strict failure,
   diagnostics and when to consult home. Update the profile DSL, template guidance, type comments,
   runtime metadata wording and release notes together. No global YAML interpolation.

The same resolved profile target must reach child permission arguments, the sandbox report, the
context loader, and applicable filesystem/OCR/ZIP policies in their respective roles. This is
lexical resolution, not authorization: preserve exact-file versus directory grants, protected-root
and symlink checks, and tool-specific restrictions. Do not change `--profile` selection,
programmatic invocation semantics, live tool arguments, prompt strings, or environment values.

## Breaking upgrade: check before switching

Under the old reader, `write: ["~/notes"]` targets `~/notes` literally beneath the runtime root. Applying the new grammar can
redirect a grant or disclose different prompt contents at preview. The unit of rollout is an
installation and the profiles it uses, not a repository checkout assumed to contain them all.

1. **Operator: establish coverage.** Enumerate CLI, wrapper, job and API uses. Under each runtime
   root, list named candidates read-only in `-config/@sys.driver-pi/`, `-config/@sys.driver-pi.pi/`
   and `-config/@sys.driver-agent.pi/`; a directory listing is not a caller list. Record the pinned
   driver, invocation cwd, selector or config, resolved file and its contents identity, runtime root
   and relevant launcher home. Account for menu choices and external files. A bare `night.yml` is
   invocation-relative; one file used under two roots needs two checks. If a legacy name collides
   or the old selection cannot be established, record the use as unresolved; do not pick a winner.
2. **Compare entries per use.** Record each affected field/index, authored spelling, old absolute
   target and proposed absolute target. Legacy `context.include` supplies `append` only when
   `append` is absent; record the actual source field. Do not merge the lists or inspect targets.
   Invalid or uncertain input is unresolved, not unaffected.
3. **No leading `~` component in a valid use: nothing to migrate for that use.** No YAML edit,
   home lookup for those lists or per-profile acknowledgment. Keep checked and unresolved uses distinct; an
   omitted use has no result.
4. The operator chooses per affected field/index: use `./~/notes` (or `./~`) to preserve the literal
   target; leave `~/notes` (or quoted `"~"`) only if home is intended. Record the decision even when
   the bytes stay unchanged. No automatic rewrites. At cutover recheck the caller list, fresh driver
   and selector resolution, final profile bytes, roots and relevant home. A new use or changed input
   invalidates the affected decision.
5. **Switch only controlled installations.** Make the manual guide available before cutover;
   reading it must not require selecting the new driver. The deployment owner pins the **driver**, not
   upstream Pi, on every entry route and verifies fresh artifact resolution before the first preview
   or launch. Check direct JSR, the tools wrapper's published fallback and workspace-local route,
   jobs and embedded callers. A warm cache, release note or passing audit on another host is not
   evidence. Unknown inventory, invalid inputs or undecided entries mean stay on the old reader.
   Noninteractive upgrades must not assume consent.

The README advertises a public unversioned JSR route. Publishing a candidate that this route can
select is not a per-installation switch. Withhold the breaking release there while its consumers are
unbounded. Use a separately controlled distribution route that cannot change what floating consumers
resolve, or defer distribution. Landing the implementation does not authorize release.

A new launcher cannot tell old and freshly authored identical YAML apart. These are upgrade-owner
obligations, not a hidden compatibility mode. Treat a later import of an old profile as a migration
before first use. For rollback, review retained home spellings against the old reader before use;
`./~/` keeps its literal meaning on both. No claim that an old reader rejects new plain strings.

## Acceptance evidence

- Use a temporary home, a separate runtime root, a nested invocation cwd and a profile outside the
  root. Give distinguishing contents to the home and literal targets; never touch the real home.
  Exercise quoted `"~"`, unquoted null, literal tildes, whitespace, and missing/denied/relative
  `HOME`. Prove ordinary paths never ask for home. With temporary home A for preview and B for
  launch, assert each stage's own targets and bundle bytes despite a conflicting child override.
- **Manual audit:** walk the guide's worked example against the disposable nested-cwd fixture in
  `-m.run.test.ts` at the old-reader baseline `7dbee3244`. Compare all three old targets, the literal
  context bytes and the duplicate spelling. Verify new-reader behavior separately with the child fixture. Check
  legacy context precedence and name-collision stops against the existing migration fixtures.
  Do not run preview on an operator's live profile as part of the procedure.
- **Child proof: control first.** Isolate the parent's `TMPDIR`, `TMP` and `TEMP` through resolution
  and argv construction. Keep the synthetic home and existing control files outside both that temp
  root and the runtime root. With no extra grants, observe that the child lacks read and write on
  the targets. A missing file or an assertion about argv does not establish a permission denial.
- Run the same fixture with the production-generated arguments and nested child cwd. Compare the
  persisted report to independent child permission observations. Read-only must not permit write;
  write-only must not permit read. Appended bytes must reach the bundle without granting access to
  their source. Observe exact files and unrelated parent/sibling controls. Removing the intended
  grant must make the positive assertion fail; never rebuild the flags from the expected report.
- Cover commas in the filename, launcher home and runtime root, including derived FFI scope. For
  accepted paths, prove exact membership without granting unintended targets. If unrepresentable,
  prove refusal before any successful preview, bundle, report or launch, even without tilde. A
  context-only comma filename still works. Verify each Deno runtime claimed; this is proof about
  scoped Deno permissions, not identical extension policy or confinement of Bash or native code.
- Trace one profile fixture through preview and launch. Compare effective paths in the report, child
  arguments, and applicable extension policy. Use separate read-only, write-only and context-only
  targets outside default scopes: prove no implicit cross-grant, context injection or widening from
  file to parent. Verify an invalid path stops before effectful consumers run. Retain a nested-cwd
  CLI selector case and a programmatic caller-path case as boundary checks.
- Start with `-u.path.test.ts` and `-m.run.test.ts` in the profile unit suite. From
  `code/sys.driver/driver-pi`, use `deno task test:profiles` and `deno task check`. Add a declared
  scoped process test for the child-permission proof if no existing harness covers it. Verify the
  rendered author guidance describes one default grammar and separates it from upgrade instructions.
