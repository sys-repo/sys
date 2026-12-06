# Runtime and tools

[Package overview](../README.md)

## Launch modes and profiles

The root and `/cli` entries run the same profile launcher. Use `--profile <name|path>` to select a
saved profile without the menu; `--non-interactive` requires it. Named profiles live under
`-config/@sys.driver-pi/`; an explicit YAML path is also accepted. Ordinary arguments after `--`
pass through to Pi.

In TUI mode, profiles control prompts, context, skills, and extensions; competing startup arguments
are rejected. Explicit `--profile` selection chooses TUI mode. The menu's `start:gui` instead hosts
the browser artifact; it does not apply the selected profile's prompt/tool configuration to that
host. See the [local GUI workflow](./gui.md).

`deno run -A jsr:@sys/tools pi` selects a workspace driver or its pinned published fallback.
For an upgrade, record the driver it actually invokes. Use `/cli/raw` only for explicit
upstream debugging without profile YAML, profile context, or the wrapper-owned default prompt. The
[library API](https://jsr.io/@sys/driver-pi/doc) exposes `Cli`/`Profiles` and `Raw`; the root `Pi`
namespace is currently empty.

## Configuration guide

The help-only DSL reads packaged guidance; it does not launch Pi or install dependencies:

```sh
deno run -ER jsr:@sys/driver-pi dsl
deno run -ER jsr:@sys/driver-pi dsl profile
deno run -ER jsr:@sys/driver-pi dsl tools ocr-pdf
deno run -ER jsr:@sys/driver-pi dsl tools zip
```

Read the root index first, then the smallest matching chapter. Add `--format skill` for agent-facing
Markdown. Profile edits apply on relaunch; only the live session's registered tools establish
callability. Generated extensions are launcher-owned artifacts, not policy files to hand-edit.

PDF OCR is disabled by default and advertised only after profile enablement and successful startup
preflight. Its chapter owns enablement YAML, bounds, dependencies, and install-consent guidance.

## Breaking change: home paths in profile YAML

In profile `read`, `write` and `append` lists, `~/notes` now resolves from the launcher's `HOME`;
ordinary relative paths still resolve from the runtime root and absolute paths stay absolute.
Earlier drivers treated the leading `~` literally, so **unchanged** profiles can grant access to
or append a different file. Do this manual check **before the first preview or launch** with the
home-expanding reader. Inspect the profile YAML, not the files it names: menu preview reads
append sources and writes their contents into a prompt bundle.

1. **List uses, not just files.** For each CLI/menu choice, wrapper, job and embedded API caller,
   record the pinned **driver**, invocation directory, selector or config, resolved profile file
   (and its revision or digest), and effective runtime root. Include external profiles. A bare
   `night.yml` is a CLI path relative to the invocation directory, not a named profile. Check named
   candidates under each root in `-config/@sys.driver-pi/`, `-config/@sys.driver-pi.pi/` and
   `-config/@sys.driver-agent.pi/`. If names collide or you cannot establish which file the old
   reader selects, mark the use **unresolved**. The same file under two roots needs two checks.
2. **Inspect three lists:** `sandbox.capability.read`, `sandbox.capability.write` and
   `sandbox.context.append`. For legacy `sandbox.context.include`, use it only if `append` is
   absent; an explicit empty `append` wins. Inspect the YAML **values**, not just matching lines.
   Only a string equal to `~` or beginning with `~/` is affected. Quoted `"~"` is a string; bare
   YAML `~` is null, not a valid path. `./~/notes`, `~alice/notes`, `$HOME/notes` and embedded
   tildes keep their meanings. Invalid YAML or a value you cannot interpret is unresolved.
3. **Record intent for every affected field and index.** Compute the old path from the runtime
   root (not the YAML directory) and the proposed path from the **launcher's** absolute `HOME`
   for that use (not the child's). If home cannot be established, stop. To preserve the literal
   target, prefix the spelling with `./`; to select home, retain the spelling and record explicit
   acceptance. Do not infer intent from which target exists. If none of the three lists uses a
   home spelling, resolving those lists needs neither `HOME` nor a YAML edit.

**Worked example:** root `/work/runtime`, launcher home `/home/lee`, invocation directory
`/work/runtime/nested/child`, profile `../../../profile.yaml`. The decisions below are examples,
not defaults. Field names are relative to `sandbox`.

| Entry | Old reader | Home-expanding reader | Example decision |
| --- | --- | --- | --- |
| `capability.read[0]: "~/read"` | `/work/runtime/~/read` | `/home/lee/read` | Keep `~/read` only if home read access is intended. |
| `capability.write[0]: "~/write"` | `/work/runtime/~/write` | `/home/lee/write` | Use `./~/write` to preserve the write grant. |
| `context.append[0]: "~/notes"` | `/work/runtime/~/notes` | `/home/lee/notes` | Use `./~/notes` to preserve the prompt input. |

Appending a file puts its contents in the prompt; it does not grant the child read access to it.
If `context.append[1]` is `"./~/notes"`, the old reader bundles the literal file only once.
Keep both spellings unchanged and the new reader selects two distinct files in this example.

**Switch only after rechecking** the caller list, driver pins, final YAML, roots, and relevant
homes. A floating driver, unknown caller, unresolved value or undecided entry means stay on the
old reader. Recheck later imports before use and retained home spellings before rolling back.

## ZIP

`zip_inspect` and `zip_test` are enabled by default for a bounded, strict ZIP32 subset. Inspection
reports structure; testing verifies every payload's size and CRC. Neither returns file contents.

Extraction is a separate next-launch opt-in:

```yaml
tools:
  zip:
    enabled: true
    extract: cooperative
```

`zip_extract` accepts exactly `{ path, to }`. The source must be readable and the destination must
be a new directory beneath an existing parent in a configured writable root. No overwrite, merge,
symlink traversal, shell fallback, or ZIP creation is provided. Only the live tool list establishes
callability; profile changes require relaunch.

The archive is validated before files are written to a private staging directory. Pi then requests
publication at the destination. Calls targeting the same destination share one host's queue; it does
not coordinate nested destinations or other processes. These are cooperative safeguards, not
hostile-filesystem confinement or native atomic no-replace publication. The 120-second budget cannot
interrupt queue waits or native I/O; an expired queued call refuses work when admitted.

Publication and cleanup are separate facts: a cleanup error can leave a complete destination or
private residue. Do not infer rollback. Integrity establishes neither provenance nor content safety.
Extraction requires the canonical dependency-selected Pi host; package overrides are refused.

See `deno run -ER jsr:@sys/driver-pi dsl tools zip` for fixed limits and policy details.

## Runtime policy

- Launches require a Git repository by default and walk upward to the nearest `.git` root.
- `--git-root cwd` disables ancestor walk-up and treats the current directory as the candidate root.
- Repository-local runtime state is anchored under `./.pi/` at the resolved Git root.
- The launcher writes wrapper-owned Pi settings to `./.pi/agent/settings.json`.
- Default launches derive scoped Deno permissions from the working directory, runtime directories,
  profile policy, and explicit extras. Scoped preview and launch refuse read, write, and FFI grant
  paths containing commas or NUL, including paths derived from runtime or temp directories. A
  context-only filename may still contain a comma; appending it does not grant access to its source.
  Final launch uses the same resolved grants as its report; preview resolves its own grants.
- The leading `deno run -A` authorizes the launcher itself. Launcher arguments `-A` and
  `--allow-all` also disable child scoping for unsafe debugging; this is not a launch default.
- Previews/startup sheets and `./.pi/@sys/log/@sys.driver-pi/*.sandbox.log.md` distinguish scoped
  versus allow-all **Deno API permissions** from process confinement. This launcher supplies no
  shell/process confinement; any enclosing protection is unknown. Native subprocesses do not inherit
  Deno read/write path bounds. Allow-all does not prove an enclosing sandbox is absent.
- Reports identify launcher version, upstream selection, profile, default/custom system prompt, and
  ordered instruction contributions without recording prompt/context bodies or environment values.
  Only the known upstream package stem with a numeric release is shown; other specifiers are
  redacted, not echoed. Unknown tool/runtime facts remain unknown.
- Menu preview skips extension materialization and OCR preflight. The profile CLI writes a fresh
  `launch-input` report after final resolution and before process launch, even when grants are
  unchanged. Its resolution timestamp is distinct from report-write time. Neither snapshot proves
  execution, live tool callability, content identity from paths, or the provider's effective prompt.
  Resolution itself may migrate profiles and write context/extensions; it is not read-only.
- Legacy `.log/@sys.driver-pi/` and `.log/@sys.driver-pi.pi/` reports migrate without overwriting
  canonical files.
