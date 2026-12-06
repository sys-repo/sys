# @sys/registry

Read JSR and npm package metadata and retrieve JSR source files.

The root exports `pkg` (package metadata). Import the `Registry` type namespace from `/t`.

- [`/jsr`](https://jsr.io/@sys/registry/doc/jsr/client), also `/jsr/client`: `Jsr` helpers for
  versions, package information, and source files.
- [`/npm`](https://jsr.io/@sys/registry/doc/npm/client), also `/npm/client`: `Npm` package metadata
  helpers.
- [`/jsr/server`](https://jsr.io/@sys/registry/doc/jsr/server): adds source manifests and optional
  filesystem writes through `Jsr.Manifest`.

## Read JSR versions

```ts
import { Jsr } from 'jsr:@sys/registry/jsr';

const result = await Jsr.Fetch.Pkg.versions('@sys/std');
if (!result.ok) throw result.error;

console.info(result.data.latest);
```

This makes a network request to JSR. Check `ok` before reading response data. Version lists and
latest-version lookups request fresh metadata by default; pass `{ fresh: false }` when a cached
response is acceptable.

`Jsr.Fetch.Pkg.info(name, version)` returns the version's manifest, exports, and normalized module
graph when available.

## Pull source files

```ts
import { Jsr } from 'jsr:@sys/registry/jsr/server';

const fetched = await Jsr.Manifest.fetch('@sys/std', '0.0.42');
if (fetched.error) throw fetched.error;

const pull = await fetched.manifest.pull({
  write: './sources',
  filter: (path) => path.startsWith('/src/'),
});
if (!pull.ok) throw pull.error;
```

This writes `/src/m.Path/mod.ts` to `./sources/@sys/std@0.0.42/src/m.Path/mod.ts`. Omit `write` for
an in-memory pull; an empty string is rejected. Use `filter` to limit what is fetched: even a pull
to disk retains the selected bodies before writing.

`file.ok` means the bytes match the manifest's SHA-256 checksum and byte size, not that they reached
disk. Each successful `pull.files` entry contains the selected `path` and a `Blob` in `data`. A disk
pull writes those same bytes, including empty files. Check `pull.ok` for the whole operation;
`written.total.files` counts successful writes, and a failed pull does not roll them back.

Use a trusted destination that no other writer will change during the pull. Writes follow links.
Existing regular files can be overwritten; other existing targets are refused. A later overwrite is
refused unless its target can be distinguished from every earlier output in the same pull.

See the [package API](https://jsr.io/@sys/registry/doc) and
[JSR API reference](https://jsr.io/docs/api) for request and result details.
