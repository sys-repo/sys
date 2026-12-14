# @sys/tools

Command-line tools for local development, artifact delivery, and workspace maintenance.

Start with help:

```bash
deno run -A jsr:@sys/tools --help
```

With no command, the CLI opens an interactive menu. Importing the package root exposes only package
metadata; it does not launch the CLI. The command above grants full Deno permissions. Run it only
with code you trust.

## Choose a command

- **Deliver artifacts:** `pull` materializes configured bundles; `serve` serves local files;
  `deploy` publishes to configured destinations.
- **Set up a workspace:** `tmpl` creates from templates and `shell` manages shell integration.
- **Work with documents and media:** `crdt` manages CRDT documents, `video` processes video, and
  `cp` copies text to the clipboard.
- **Run and maintain tools:** `pi` launches the agent harness; `upgrade` updates the local
  `@sys/tools` installation.

Use each command's `--help` for options and `dsl` for operational guidance. See the
[package API](https://jsr.io/@sys/tools/doc) for programmatic entry points.

## Static Serve status

Serve may display canonical Dist manifest metadata, but it does not require an independent pin or
verify served payload bytes. The displayed digest does not authenticate those bytes; size and build
time are descriptive manifest metadata, not measured or verified payload facts.

## Deploy to R2

Deploy checks the byte count and SHA-256 of each asset buffer it sends to R2 against the selected
`dist.json`, including on a forced push. It publishes the retained manifest bytes only after all
scheduled asset writes succeed. A failed asset check prevents that upload, the manifest write, and
pruning; other asset writes may already have completed and are not rolled back.

Deploy does not read back skipped remote assets to verify them. Even when all assets are skipped,
Deploy writes `dist.json` if its bytes differ from the remote copy.

## Deploy failure observations

`Deploy` from `@sys/tools/deploy` exposes two lookups for exceptions escaping either `Deploy.push`
overload:

- `Deploy.Error.diagnostic(error)` returns copied, frozen failure facts, or `undefined` for an
  unrecognized identity.
- `Deploy.Error.permission(error)` returns the captured runtime permission denial, if any. Use
  `diagnostic` to distinguish an unrecognized error from a recognized failure without a denial.

Both accessors use the exact object recorded by this module instance. They do not inspect properties
or causes, accept matching shapes, or unwrap caller-created errors. Primitive rejections pass
through unchanged and are not recognized.

A diagnostic contains a closed `reason`, optional `missingEnv` names supplied only by input
admission, and optional safe `r2` classification. Provider metadata cannot supply missing-name
advice. Reused provider errors receive separate outer exceptions; directly rethrown admission
exceptions retain their first observation without call-specific facts.

These accessors do not sanitize exceptions. Detailed thrown messages and causes can contain
sensitive data; callers own redaction, configured-name checks, and presentation. The permission
result preserves the denial observed at the Deploy boundary, not necessarily the original exception
before transport-layer transformations.

## Deploy local state

For `build+copy`, every canonical source owns persistent build coordination at
`<source>/-dev/deploy/.sys.rooted/locks/`. Different endpoint workspaces building the same source
share that ownership. Aliases resolve to the canonical source; its namespace parent is not a state
owner. Deploy refuses unavailable write authority, symlinks, and invalid directory identities rather
than falling back to another location.

These lock files survive release so cooperating processes keep using the same inode. Do not put them
in disposable `.tmp` or `dist` directories, or remove/replace the coordination directory during a
build. Build staging copies the source's `dist`, not its development state. Package publication must
also exclude the coordination metadata; this workspace's `.gitignore` contains `.sys.rooted/`.

Staging ownership is separate: its metadata belongs to the caller's cwd. Run operational endpoints
from a dedicated development/deployment workspace, not a library namespace. Copy-only mappings do
not create build-source coordination state.

**Cutover from older Deploy versions:** stop all cooperating builds before switching from the old
source-parent lock namespace to the source-owned one. Old and new versions must not build the same
source concurrently: their locks do not interoperate. Retire only attributed obsolete metadata after
confirmed quiescence and explicit cleanup approval. File age or an empty lock file is not evidence
that deletion is safe. Deploy does not automatically migrate or delete old metadata.

## Producing a Dist content pin

For a prepared payload directory, `crypto hash ./dist` displays its canonical `sys.dist/v2` content
pin. Run it through the CLI above:

```bash
deno run -A jsr:@sys/tools crypto hash ./dist
```

By default the hash job does not save `dist.json`; add `--save` to write it in the target directory.
This is not a blanket read-only CLI guarantee: interactive preflight can offer junk-file deletion.
Computation selects an inventory rather than verifying the complete tree. See the
[shared producer contract](../sys/fs/README.md#produce-a-content-pin) for selection, child reuse,
and save-failure limits.

Computing a pin, saving a document, and establishing independent trust are separate acts. Give Pull
the producer's full scheme/digest through a trusted channel independent of the artifact download,
not a checksum of `dist.json`. Old manifest-checksum expectations require explicit rebuilding and
recording of canonical content pins; renaming their fields cannot migrate their meaning.

## Content-pinned Dist bundles

Pull verifies a Dist bundle against an independently supplied `{ scheme: 'sys.dist/v2', digest }`
content pin. The digest binds exact payload paths, file checksums, and byte lengths—not serialized
`dist.json`. Root manifest package labels, build metadata, and JSON serialization are outside
content identity; metadata inside payload files remains content. `manifestChecksum` separately
identifies exact document bytes. A pin is only as trustworthy as its source: hashing the same
download cannot establish the publisher's authority.

The store keeps generations by pin. Rooted seals them by clearing filesystem write bits and checking
the resulting mode state. This is point-in-time resistance to modification—not an OS sandbox,
retention lock, hostile-process boundary, ACL guarantee, or sudden-power-loss guarantee.

An optional projection is a mutable copy for local use. Its HTML may be rewritten, and it inherits
neither the generation's verification evidence nor its sealing evidence. `create` refuses an
occupied target. `replace` removes the existing target before promotion and does not restore it if a
later step fails; it is not rollback-safe replacement.

Use the standard configuration layout: `<workspace>/-config/@sys.tools.pull/<name>.yaml`. Pull
derives the workspace anchor two levels above the YAML directory, then resolves YAML `dir` from that
anchor (`.` selects the anchor; an absolute `dir` is used directly). `store` and `project.dir`
resolve beneath that resulting directory, not the terminal's current directory. Moving a
configuration can therefore change output locations without changing its contents.

Create a saved Pull configuration through the CLI. Replace the example URL and content digest with
your publisher's independently supplied values:

```bash
deno run -A jsr:@sys/tools pull add \
  --config ./-config/@sys.tools.pull/components.yaml \
  --manifest https://example.com/ui.components/dist.json \
  --scheme sys.dist/v2 \
  --digest 'sha256-<publisher-provided-content-digest>' \
  --store ./.dist-store \
  --project ./view/components \
  --mode replace
```

Saving the configuration and making the files available are separate operations. Run the saved
configuration when you need the files:

```bash
deno run -A jsr:@sys/tools pull --non-interactive \
  --config ./-config/@sys.tools.pull/components.yaml
```

To disable the CLI's automatic upgrade advisory checks:

```bash
deno run -A jsr:@sys/tools --no-upgrade-check
SYS_TOOLS_NO_UPGRADE_CHECK=1 deno run -A jsr:@sys/tools
```
