# Testing

`@sys/testing` provides Deno-native BDD registration, assertions, and scoped fixtures for web,
server, filesystem, and browser tests.

## Verify

```sh
deno task check
deno task test
CHROME_BIN="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" deno task test:browser
deno task dry
```

`deno task test` runs ordinary units without subprocess authority, then isolated sanitizer fixtures
with Deno-only authority. It excludes browser tests.

### Browser authority

For browser proof tasks, set `CHROME_BIN` in the environment that starts the task. Use the canonical
absolute path to a trusted Chrome executable, not a symlink or an application directory. The example
above shows macOS. Linux CI supplies its host's canonical path. A missing or empty selection stops
the proof before bundling. Unlike `Browser.load`, proof tasks do not search for Chrome or read
project environment files.

The browser task rejects permission-list delimiters, binds that same path to both Deno's sole run
grant and the Browser launch argument, then removes `CHROME_BIN` from the proof process.

Preflight records the selected path. The task runs browser units without subprocess access, then
prepares the bundle with Deno-only access. The Chrome launcher can run only Deno. It asks a separate
process with no run permission to check the path against preflight before granting it to the
integration tests. Those tests can start Chrome but not Deno.

Postflight can run only the host process-list command. It checks for surviving processes and files
before releasing the preflight record. If any phase fails, the task stops. Inspect the remaining
evidence in `./.tmp/browser-proof` before retrying; preflight will not overwrite it.

The boundary is deliberately narrow. It proves which pathname the Deno proof process may execute,
not what that file is or what Chrome may do. If a trusted caller sets `CHROME_BIN=/bin/sh`, Deno
will faithfully grant `/bin/sh`; the browser run should fail, but the selection itself is not
attested. Likewise, executable replacement after validation and Chrome's arguments or descendants
remain operating-system concerns. The finite task prevents browser-test code from directly launching
Deno, shells, Node, package managers, or unrelated executables when the caller selected Chrome; it
does not claim to sandbox Chrome. Ordinary Browser API discovery remains a convenience, not this
proof.

## Browser tests

Import `Browser` from `@sys/testing/server`.

For a custom launcher, use `Browser.Executable.admitFromEnv({ writableRoots })` to select and
validate `CHROME_BIN`. In the isolated child, recheck the path passed by the launcher with
`Browser.Executable.admit(path, { writableRoots })`. This call never reads the environment. Both
calls require every directory the child can write to. Neither attests the selected binary.

`Browser.load(...)` loads one URL and reports browser errors.

Use `Browser.Proof` for a package test that needs to bundle and serve one browser page:

- The trusted task calls `Browser.Proof.run({ scratch, page, test })` and propagates its exit code.
  Use fixed package-relative paths under `./.tmp/` and `./src/`. The launcher needs read access to
  inspect a caller-selected `CHROME_BIN` before it can safely construct a permission list. Give it
  only Deno run access, `CHROME_BIN` and `DENO_DIR` environment access, and write access to the
  dedicated scratch directory.
- The package owns the `test-browser` preset: write only to that same directory, network only to
  `127.0.0.1`, and environment access to `TMPDIR`. The launcher clears inherited environment values,
  supplies the test's read and run grants, and passes the admitted Chrome path as the sole argument.
- The test takes that argument as `executablePath` and calls
  `Browser.Proof.load({ executablePath, handle })`. Testing rechecks the path, serves `/` and
  `/page.js`, and passes other requests and the listener origin to `handle`. Check the returned
  `Browser.load` evidence **and** the fixture's observed effect. A clean page load alone does not
  prove the browser completed the test.

Only a successful test process releases `page.js`. Inspect any retained files before clearing the
scratch directory. A subsequent run refuses to overwrite them.

`Browser.ServiceWorker.scenario(...)` runs an ordered sequence of `navigate`, `reload`, `update`,
and `observe` actions in one temporary Chrome profile. The first navigation fixes the origin.
Results are frozen snapshots of that run; they say nothing about another browser profile.

The public API does not expose arbitrary page evaluation, the CDP client, launch flags, or the
profile path.

## Execution

The BDD API registers native Deno tests. Deno owns scheduling, sanitizers, permissions, timeouts,
diagnostics, and reporting.

Top-level options pass to `Deno.test`. Supported nested options pass to `Deno.TestContext.step`.
Nested permissions and timeouts are rejected because Deno steps cannot enforce them.

Operation and resource sanitizers are enabled at the workspace root. Parent teardown may finish work
started by a nested step before Deno checks the parent. Opt out only on the affected top-level test
with `sanitizeOps: false` or `sanitizeResources: false`.

`todo` registers an ignored test with a visible `[todo]` name. Its body does not run.

Use `node:test` only for compatibility. Deno runs Node-compatible tests without operation, resource,
or exit sanitizers.

## Write a test

Name module contract tests `-.test.ts` and focused tests `-m.<subject>.test.ts`. Deno discovers
`*.test.ts`; the leading hyphen keeps tests beside their source.

```ts
import { describe, expect, it } from '@sys/testing';

describe('My Suite', () => {
  it('returns the expected value', () => {
    expect(123).to.eql(123);
  });
});
```

Use `.equal` only for identity and `.eql` for structural equality.

Use the server entry point when a test needs filesystem or browser helpers:

```ts
import { describe, expect, Fs, it, Path } from '@sys/testing/server';
```

## Web fixtures

A Web fixture owns a temporary runtime change and restores the prior property descriptor.

`@sys/testing/web` provides `Property` transactions plus ready-made `Fetch` and `WebSocket`
fixtures. Both fixtures build on `Property`, so setup, rollback, and restoration follow one
contract.

Import the fixtures from `@sys/testing/web`:

```ts
import { WebFixture } from '@sys/testing/web';
```

Every mock handle supports `using` and `.dispose()`. Successful disposal restores the exact prior
descriptor; repeated disposal has no effect.

`WebFixture.Property.isCleanupError(error)` identifies incomplete cleanup. The error's `rollback`
handle retries only unfinished work, including after a `using` scope. If the scope body and disposal
both fail, JavaScript throws a `SuppressedError` containing both failures.

Dispose nested mocks in reverse creation order (LIFO); a `using` scope does this automatically. Do
not mutate an owned property or mock the same target and property in parallel tests.

### Property

Use `Property.mock` to replace one or more own properties in one transaction.

```ts
const target = {};

{
  using mock = WebFixture.Property.mock([
    {
      target,
      key: 'status',
      descriptor: { configurable: true, value: 'testing' },
    },
  ]);

  Object.getOwnPropertyDescriptor(target, 'status')?.value; // "testing"
}

Object.getOwnPropertyDescriptor(target, 'status'); // undefined
```

A new property must be configurable so it can be removed. For ordinary objects, irreversible changes
are rejected before any target is mutated.

Setup installs every entry or rolls back in LIFO order. If setup rollback or disposal cannot finish,
the cleanup error retains a `rollback` handle for the remaining entries.

Proxies and host objects must report stable, truthful descriptors. If restoration is blocked,
correct the blocking condition and call `rollback` again.

### Fetch

`Fetch.mock` replaces `globalThis.fetch`. The replacement controls all Fetch behavior, including
abort handling.

```ts
{
  using mock = WebFixture.Fetch.mock(async (input, init) => {
    const request = new Request(input, init);
    request.signal.throwIfAborted();
    return Response.json({ ok: true });
  });

  await fetch('https://example.test/data');
}
```

### WebSocket

`WebSocket.mock` replaces `globalThis.WebSocket` with a small deterministic test double. It provides
`url`, `readyState`, state constants, microtask-driven open and close events, and a no-op `send`. It
does not model messages, protocols, or `CloseEvent` metadata.

```ts
{
  using mock = WebFixture.WebSocket.mock();
  const socket = new WebSocket('ws://example.test/socket');
}
```

## Mock the DOM

`DomMock` installs a server-side DOM for a test suite. Importing the entry does not install DOM
globals; `init` registers lifecycle hooks, `polyfill` installs the DOM, and `afterAll` restores the
prior environment.

```ts
import { afterAll, beforeAll } from '@sys/testing/server';
import { DomMock } from '@sys/testing/server/dom';

DomMock.init({ beforeAll, afterAll });

document.addEventListener('keydown', (event) => {
  // Handle the event.
});

const event = DomMock.Keyboard.keydownEvent('z');
DomMock.Keyboard.fire(event);
```

Call `DomMock.unpolyfill()` only when a test must restore the environment before `afterAll`.
