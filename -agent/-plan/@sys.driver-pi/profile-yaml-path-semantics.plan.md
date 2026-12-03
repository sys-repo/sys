@sys.driver-pi
profile-yaml-path-semantics.plan.md
- [x] 9e98e9ee1 refactor(driver-pi): resolve profile-authored paths once before use
- [x] 6738f78fb fix(driver-pi): preserve exact filesystem grants in child permission arguments
- [ ] refactor(driver-pi): move aggregate test suites into a task script
- [ ] feat(driver-pi): audit existing profile paths before launcher upgrades
- [ ] feat(driver-pi)!: expand home paths by default in profile YAML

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
   `code/sys.driver/driver-pi/src/m.cli/m.profiles/u/`, `u.path.ts` owns the base rule;
   `u.resolve.run.ts` resolves profile reads twice and mixes them with programmatic caller inputs on
   the extension route; `u.context.ts` resolves appended paths separately. Produce the three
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
3. **Provide the read-only upgrade audit under the old semantics**, usable before selecting the
   breaking launcher. It inspects policy values, not target contents. Do not call `resolveRun` or
   normal startup to audit: those can migrate YAML and materialize context. See the cutover below.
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

An existing `write: ["~/notes"]` targets a literal directory today. Applying the new grammar can
redirect a grant or disclose different prompt contents at preview. The unit of rollout is an
installation and the profiles it uses, not a repository checkout assumed to contain them all.

1. **Declare the uses being checked.** The deployment owner supplies the CLI, wrapper, job and API
   callers. For each use, record the driver artifact, selector or concrete config, invocation cwd,
   resolved profile path and contents identity, runtime root and launcher home when relevant. One
   file used under two roots is two uses. A bare `night.yml` is a path, not a named profile;
   `Profiles.run({ cwd, config })` need not select from any named-profile directory.
2. **Report coverage, not an installation-wide verdict.** List the checked uses, affected entries
   and unresolved inputs separately. Enumerate named profiles in `-config/@sys.driver-pi/` and the
   legacy `-config/@sys.driver-pi.pi/` and `-config/@sys.driver-agent.pi/` directories read-only.
   Follow old-reader migration precedence: a name collision is unresolved; `context.include` feeds
   `append` only when `append` is absent. Do not merge those lists, run migrations, read context
   targets or scan unrelated directories. The audit cannot discover a caller the owner omitted.
3. **No leading `~` component in those lists: nothing to migrate.** No YAML edit, home lookup or
   per-profile acknowledgment. Otherwise report each affected profile, field/index, authored text,
   old absolute target and proposed absolute target before any preview, bundle or child launch.
   Never infer intent from whether either target exists.
4. The operator chooses per affected field/index: use `./~/notes` (or `./~`) to preserve the literal
   target; leave `~/notes` (or quoted `"~"`) only if home is intended. Record the decision even when
   the bytes stay unchanged. No automatic rewrites. At cutover recheck the caller list, fresh driver
   and selector resolution, final profile bytes, roots and relevant home. A new use or changed input
   invalidates the affected decision.
5. **Switch only controlled installations.** The release owner makes the audit available in an
   independently selectable old-semantics build. The deployment owner pins the **driver**, not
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
- Audit disposable inventories with a legacy-only name, a name collision, `include` with and without
  `append`, an external selector from a nested cwd and one API config used under two roots. Compare
  against the old reader on separate copies. Check the reported population and unresolved uses. The
  audit must not edit profiles, read context files, write bundles or launch a child. Exercise both
  operator choices and invalidate stale results after an input change or added caller.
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
