# @sys/process

Write task entry points and manage child processes in Deno on POSIX systems such as macOS and Linux.
These helpers use native Deno and host-process APIs, not just portable web APIs.

The root and [`/process`](https://jsr.io/@sys/process/doc/process) export `Process`:

- `main` passes the process arguments to your task and applies the exit code it returns.
- `capture` runs a command without a shell, with optional bounded stdin and caps on retained output.
- `inherit` shares the parent's standard streams, suitable for interactive commands.
- `inheritSequence` waits for each inherited command to exit before starting the next. It returns
  the first nonzero exit code, or `0` if all succeed or the list is empty. If `inherit` rejects, the
  sequence rejects. No command starts after a nonzero exit or rejection.
- `spawn` returns a child handle with streaming output. Await its disposal when finished.
- `sh` and `run` execute shell scripts. Do not interpolate untrusted input into shell source.

## Run a task from the command line

Use `import.meta.main` to run the task from the shell or import it in a test without starting it:

```ts
import { Process } from 'jsr:@sys/process';

export async function run(argv: string[]) {
  const { code } = await Process.inherit({ cmd: 'deno', args: ['check', ...argv] });
  return code;
}

if (import.meta.main) await Process.main(run);
```

Your task gets a fresh array of raw arguments. Parse or validate them in the task. To pass a child’s
exit code to the shell, return it explicitly. Returning nothing leaves the current status unchanged.

`Process.main` awaits the task without forcing the process to exit. Throws and rejections propagate
unchanged.

## Capture command output

```ts
import { Process } from 'jsr:@sys/process';

const bytes = new TextEncoder().encode('hello world\n');
const result = await Process.capture({
  cmd: '/bin/cat',
  args: [],
  stdin: { bytes, maxBytes: 4_096 },
  stdoutOverflow: 'stop',
  maxStdoutBytes: 4_096,
  maxStderrBytes: 1_024,
  executionTimeout: 5_000,
});

if (result.outcome === 'failed' || result.outcome === 'failed-to-start') throw result.error;
if (!result.success) throw new Error(`Capture ${result.outcome} (exit ${result.code})`);
console.info(result.stdout); // Complete stdout bytes, even if stderr was truncated.
```

The example needs permission to execute `/bin/cat`. If stdin exceeds `maxBytes`, capture rejects
before starting the child. Otherwise it copies the bytes before spawn, writes them, and closes stdin
for EOF. Omit `stdin` when no input is needed.

- **Diagnostic prefix:** By default, capture retains up to each byte cap and drains the rest. Check
  `stdoutTruncated` and `stderrTruncated`; a successful exit can still have truncated output.
- **Complete stdout:** Set `stdoutOverflow: 'stop'` and use `stdout` only on `success`. On stdout
  overflow, `outcome` is `failed` and `failures[].phases` includes `stdout:overflow`. Other phases
  may report cleanup errors. Stderr truncation does not invalidate complete stdout.

With stdin or stop-on-overflow, `executionTimeout` and abort stay active through pipe settlement,
even after the direct child exits. Cleanup has a separate budget, so the timeout is not a return
deadline. Use `outcome`, not the exit code alone: a capture can time out with exit code `0`.

Invalid arguments may reject the call.

## Child ownership and host authority

`Process.spawn` and `Process.capture` acquire a `Deno.ChildProcess`: a handle with authority over
that child. Starting it requires permission for the chosen executable. Cleanup signals the owned
handle directly; it does not need permission to signal arbitrary process IDs.

In contrast, `Process.isRunning`, `Process.Terminate.pid`, and `Process.Terminate.port` inspect or
signal arbitrary host processes. They require the corresponding host-command and PID-signalling
permissions—ambient authority, separate from the child handle. Do not use them as substitutes for
disposing a child you own.

## Tests with restricted permissions

Tests ending in `.process.ts` stay outside default `*.test.ts` discovery. Each must be named
explicitly in a package task that selects its matching restrictive permission profile. Adding the
file without that task is not evidence that the boundary was tested.

- `deno task test:process` checks `Process.main`, signal handling and `Process.spawn` cleanup with
  executable authority limited to `deno`.
- `deno task test:retention` tests release of owned references with exposed GC and no runtime
  permissions. It uses injected children, not OS processes.
- `deno task test:unit` covers bounded stdin in `Process.capture` under broader permissions, not the
  restricted-permission boundary.
