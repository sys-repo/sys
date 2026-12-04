@sys.driver-pi
profile-skill-paths.plan.md
- [x] 66219653c feat(driver-pi): admit native skill paths from profiles

## Operator contract

Opt a profile into a skill directory once. Add a skill there, use Pi's `/reload`, then invoke it
with `/skill:summarize`. Neither the profile nor the driver changes when the next skill is added.

Proposed profile YAML:

```yaml
skills:
  - .pi/skills
  - shared/skills/outline/SKILL.md
```

`skills` is an optional ordered list of literal local paths. Omitted and `[]` both admit no
profile skill paths. A directory selects what Pi discovers there, including future additions; a
Markdown file selects that entry, not its siblings. The example admits a new project skill but not
`shared/skills/translate/SKILL.md`. Directories and files compose without a filter language.

## Decision and ownership

The profile selects sources; Pi owns discovery, diagnostics, advertisement, command expansion and
reload. In pinned Pi 1.7.0, `DefaultResourceLoader.reload` retains explicit skill paths under
`--no-skills`, and `updateSkillsFromPaths` loads them without defaults. Local settings alone do not
reach that branch under profile launch. Context append is eager prompt text, not a native skill.
Package resource filters solve a different problem. Do not add a registry, glob/ignore matcher,
installer, prompt adapter, settings rewrite or provider-specific integration.

Implement one vertical change in `code/sys.driver/driver-pi`:

- Start with `PiCliProfiles` in `src/m.cli/m.profiles/t.ts` and its closed YAML schema in
  `u.schema/s.root.ts`. Reject malformed entries, including blank paths (never resolve one to the
  runtime root). Accept literal local paths, not package specifiers or shell expressions.
- Extend the authored path resolver in `m.profiles/u/u.path.ts`. Ordinary relative paths start at
  the runtime root, not the profile's directory or child cwd; absolute paths stay absolute. Use the
  existing authored `~` / `~/` launcher-HOME rules, not the child's isolated HOME. Resolve paths
  only; do not walk a directory or turn it into a startup snapshot.
- In `m.profiles/u/u.resolve.run.ts`, emit one driver-authored `--skill` / absolute-path argument
  pair per entry, in profile order. Retain `--no-skills` and the caller passthrough guard. Do not
  modify raw launch behavior, existing profiles, shared settings, tool selection or grants.
- Document the example, directory trust and reload boundary in the profile DSL. If preview or
  launch reporting describes the selection, report authored launch inputs, never a live catalog.

## Trust and lifecycle

Admission is not a read, write or execution grant. Use sources already readable under the
profile. A directory opts into Pi's native traversal of a trusted tree, including symlinks to
readable targets. It is not a physical containment guarantee. Exclusion from the catalog likewise
does not make a file unreadable. Preserve protected runtime paths and all existing access checks.

Pi reads Markdown during discovery to parse frontmatter; the ordinary skill advertisement contains
metadata and location, not the body. Explicit invocation expands the current body and arguments;
expansion does not run a script. `/reload` rescans the admitted paths, not the profile YAML. A
change to source selection or grants requires relaunch. Preserve native duplicate-name diagnostics
and same-file deduplication rather than assigning aliases or inventing override rules.

## Proof

Use isolated fixtures and a test-owned HOME. First pin schema, path resolution, argument order and
unchanged capabilities with focused profile tests. Then exercise the pinned Pi host through the
profile launch path without a live provider or personal settings. The observable is the catalog,
prompt metadata and command expansion, not just the generated argv.

1. **Closed.** With eligible project, ancestor, user and settings/package fixtures, omitted and
   empty lists advertise no ambient skills and expand none, before or after reload. Caller skill
   passthrough remains rejected. This is not a promise of zero filesystem probes.
2. **Opt in once.** From a nested cwd with a competing `.pi/skills`, select the runtime-root
   directory. Observe metadata but no body in the advertisement. Add a second valid skill and
   reload without touching YAML; `/skill:summarize text` expands its current body and `text`.
3. **Mixed sources.** With the example above, adding a sibling beside the exact file does not
   admit it. Verify native first-wins diagnostics for distinct entries of the same name, same-file
   deduplication and the documented behavior of a symlink to a readable fixture.
4. **Policy stays put.** Change only the test profile: reload keeps the prior selection; relaunch
   applies the new one. Compare effective grants and tools. An out-of-scope supporting file stays
   denied; discovery and command expansion do not execute a bundled script.

The admitted Pi 1.7.0 host verified the catalog and current-body expansion across native reload,
exact-file sibling exclusion, and relaunch behavior. A separate disposable host check verified
symlink discovery with a link-present and link-absent control while the target stayed readable.
This proof did not exercise TUI keystrokes or dispatch a live provider.

## Return after implementation

[Originating request and original prompt](./profile-skill-paths.plan/scotty-return.md) for the
separate operator follow-up. It motivates this work but is not a dependency or acceptance test.
