import type { t } from './common.ts';

/**
 * Host and child-process contracts for `Process`.
 */
export declare namespace Process {
  /**
   * Host and child process capabilities.
   * https://docs.deno.com/api/deno/~/Deno.Command
   */
  export type Lib = {
    /** Script helpers for preparing shell template strings. */
    readonly Script: ScriptLib;

    /** OS signal subscriptions for the current process. */
    readonly Signal: Signal.Lib;

    /** Standard token a child process can print to stdout to mark readiness. */
    readonly readyToken: 'PROCESS_READY';

    /** Canonical host-process stdout capability. */
    readonly stdout: Stdout;

    /**
     * Run an entry point with a fresh copy of the raw process arguments.
     * Return an exit code to set the process status, or nothing to leave it unchanged.
     * Waits for the task to finish and propagates errors without forcing an exit.
     */
    main(run: (argv: string[]) => t.Awaitable<number | void>): Promise<void>;

    /**
     * Determine whether an arbitrary OS process currently accepts signal delivery.
     * Requires ambient authority to execute the host `kill` inspection command; owned-child
     * disposal does not grant or use this capability.
     */
    isRunning(pid: number): boolean;

    /** Local port inspection helpers. */
    readonly Port: Port.Lib;

    /** Process termination helpers. */
    readonly Terminate: Terminate.Lib;

    /**
     * Execute a <unix> command on a child process
     * and wait for response.
     */
    invoke(config: t.Process.InvokeArgs): Promise<t.Process.Output>;

    /**
     * Execute a no-shell argv command with bounded stdout/stderr capture.
     * Post-spawn execution or cleanup failures return the `failed` result variant.
     */
    capture(config: t.Process.CaptureArgs): Promise<t.Process.CaptureOutput>;

    /**
     * Execute a command with child stdio inherited from the parent terminal.
     * Useful for interactive tools/prompts.
     *
     * NB: `silent` has no effect for this method.
     */
    inherit(config: t.Process.InvokeArgs): Promise<t.Process.InheritOutput>;

    /**
     * Run inherited commands in order, awaiting each exit before starting the next.
     * Return the first nonzero exit code, or 0 if all succeed or the list is empty.
     * An `inherit` rejection propagates. No command starts after a nonzero exit or rejection.
     */
    inheritSequence(commands: readonly t.Process.InvokeArgs[]): Promise<number>;

    /**
     * Execute a command in a fire-and-forget manner,
     * detaching stdio and unref'ing the child so the host
     * process is free to exit immediately.
     */
    invokeDetached(config: t.Process.InvokeArgs): { pid: number };

    /**
     * Spawn a child process to run a <unix>-like command and retrieve its streaming handle.
     * Failures before child acquisition throw. Failures after acquisition return a terminalizing
     * handle whose readiness and disposal expose setup and cleanup truth.
     */
    spawn(config: t.Process.SpawnArgs): t.Process.Handle;

    /**
     * Run an <shell> command.
     */
    sh(options?: t.Process.ShellOptions): t.Process.Shell;
    sh(path: t.StringPath): t.Process.Shell;

    /**
     * Runs a multiline shell script with sane defaults
     * for strictness and output control.
     */
    run(script: string, opts?: t.Process.ShellOptions): Promise<t.Process.Output>;
  };

  /**
   * OS signal subscriptions for the current process.
   */
  export namespace Signal {
    /** Current-process signal registration. */
    export type Lib = {
      /** Register a listener; the host may change its default signal handling while attached. */
      on(name: Name, handler: () => void): Subscription;

      /** @deprecated Use `Process.readyToken` for child stdout readiness. */
      readonly ready: 'PROCESS_READY';
    };

    /** Accepted names; delivery is host-dependent. */
    export type Name = 'SIGINT' | 'SIGTERM' | 'SIGHUP' | 'SIGWINCH';

    /** `attached` reports registration, not delivery; unexpected registration errors throw. */
    export type Subscription =
      | {
        readonly kind: 'attached';
        /** Remove this registration; a thrown removal can be retried. */
        readonly dispose: () => void;
      }
      | { readonly kind: 'unsupported' };
  }

  /** Canonical host-process stdout capability. */
  export type Stdout = {
    /** Determine whether stdout is attached to a terminal. */
    isTerminal(): boolean;
    /** Write complete UTF-8 text synchronously to stdout. */
    write(text: string): void;
  };

  /** Script helpers for preparing shell template strings. */
  export type ScriptLib = {
    /** Dedent a template literal. Matches repo-wide `Str.dedent`. */
    t(strings: TemplateStringsArray, ...values: unknown[]): string;

    /** Dedent and trim all outer blank lines. */
    tight(strings: TemplateStringsArray, ...values: unknown[]): string;
  };

  /**
   * Local port inspection contracts.
   */
  export namespace Port {
    /** Local port inspection helper API. */
    export type Lib = {
      /**
       * Discover TCP LISTEN sockets matching a local port target.
       * This is ambient host inspection and requires authority for its backing command.
       */
      listeners(input: Input): Promise<readonly Listener[]>;
    };

    /** Supported listener protocol for local port inspection. */
    export type Protocol = 'tcp';

    /** Port target shorthand or structured target. */
    export type Input = number | TargetInput;

    /** Structured local port target. */
    export type TargetInput = {
      readonly port: number;
      readonly host?: string;
      readonly protocol?: Protocol;
    };

    /** Normalized local port target. */
    export type Target = {
      readonly port: number;
      readonly protocol: Protocol;
      readonly host?: string;
    };

    /** TCP listener discovered for a local port target. */
    export type Listener = {
      readonly pid: number;
      readonly protocol: Protocol;
      readonly port: number;
      readonly name: string;
      readonly host?: string;
      readonly command?: string;
    };
  }

  /**
   * Process termination contracts.
   */
  export namespace Terminate {
    /** Process termination helper API. */
    export type Lib = {
      /**
       * Terminate an arbitrary process id with bounded graceful escalation.
       * Unlike `Handle.dispose`, this requires ambient PID inspection and signalling authority.
       */
      pid(pid: number, options?: Options): Promise<Result>;

      /**
       * Terminate arbitrary TCP listener process ids bound to a local port target.
       * Requires ambient host inspection and PID signalling authority.
       */
      port(input: Process.Port.Input, options?: Options): Promise<Port.Result>;
    };

    /** Result status for arbitrary process id termination. */
    export type Status = 'not-running' | 'terminated' | 'killed' | 'still-running';

    /** Signal attempt emitted while terminating an arbitrary process id. */
    export type Action = {
      readonly signal: Deno.Signal;
      readonly ok: boolean;
      readonly error?: unknown;
    };

    /** Options for arbitrary process id termination. */
    export type Options = {
      /** Grace window after SIGTERM before SIGKILL escalation. Defaults to 1000ms. */
      readonly timeout?: t.Msecs;
      /** Send SIGKILL immediately instead of attempting SIGTERM first. */
      readonly force?: boolean;
    };

    /** Result from arbitrary process id termination. */
    export type Result = {
      readonly pid: number;
      readonly status: Status;
      readonly actions: readonly Action[];
    };

    /**
     * Port listener termination contracts.
     */
    export namespace Port {
      /** Aggregate status for port listener cleanup. */
      export type Status =
        | 'not-listening'
        | 'terminated'
        | 'killed'
        | 'partial'
        | 'still-running';

      /** Result from terminating listener process ids for a local port target. */
      export type Result = {
        readonly target: Process.Port.Target;
        readonly status: Status;
        readonly listeners: readonly Process.Port.Listener[];
        readonly results: readonly Terminate.Result[];
      };
    }
  }

  /** Ways to handle `stdin` on a spawned child process. */
  export type Stdio = 'piped' | 'inherit' | 'null';

  /** Direction of a STDIO stream. */
  export type StdStream = 'stdout' | 'stderr';

  /** Arguments passed to the `Process.invoke` method. */
  export type InvokeArgs = {
    args: string[];
    cmd?: string;
    cwd?: string;
    /** Do not inherit the parent environment; expose only `env` and owned command defaults. */
    clearEnv?: boolean;
    env?: t.Process.Env;
    silent?: boolean;
  };

  /**
   * Arguments passed to `Process.capture`.
   * With stdin or stop-on-overflow, execution timeout and abort cover status and pipe settlement.
   * Terminal cleanup has its own shared budget; it may outlast the execution timeout.
   */
  export type CaptureArgs = {
    args: string[];
    cmd?: string;
    cwd?: string;
    /** Do not inherit the parent environment; expose only `env` and owned command defaults. */
    clearEnv?: boolean;
    env?: t.Process.Env;
    signal?: AbortSignal;
    /** Execution timeout duration in milliseconds within `[0, Time.Delay.MAX]`. */
    executionTimeout?: t.Msecs;
    /** Snapshot these bytes before spawn, write them to the child, then close stdin. Default: null stdin. */
    stdin?: { bytes: Uint8Array; maxBytes: number };
    /** Stop on the first excess byte with a `stdout:overflow` failure. Default: truncate and drain. */
    stdoutOverflow?: 'truncate' | 'stop';
    maxStdoutBytes: number;
    maxStderrBytes: number;
    /** Termination grace in milliseconds after SIGTERM before SIGKILL, within `[0, Time.Delay.MAX]`. */
    terminationGrace?: t.Msecs;
  };

  /** Terminal output variants returned by `Process.capture`. */
  export type CaptureOutput =
    | CaptureExitedOutput
    | CaptureTimedOutOutput
    | CaptureCancelledOutput
    | CaptureFailedOutput
    | CaptureFailedToStartOutput;

  /** Shared bounded capture output fields. */
  export type CaptureBaseOutput = {
    readonly stdout: Uint8Array;
    readonly stderr: Uint8Array;
    readonly text: { readonly stdout: string; readonly stderr: string };
    readonly stdoutTruncated: boolean;
    readonly stderrTruncated: boolean;
    toString(): string;
  };

  /** Termination metadata for naturally exited capture results. */
  export type CaptureNoTermination = {
    readonly reason: null;
    readonly actions: readonly t.Process.Terminate.Action[];
  };

  /** Termination metadata for timeout/cancellation capture results. */
  export type CaptureTermination<R extends 'timeout' | 'cancelled'> = {
    readonly reason: R;
    readonly actions: readonly t.Process.Terminate.Action[];
  };

  /** Ordered failure phase emitted by a spawned capture operation. */
  export type CaptureFailurePhase =
    | 'setup'
    | 'status'
    | 'status:settle'
    | 'termination'
    | 'stdout:overflow'
    | 'pipes:settle'
    | `stdin:${'write' | 'close' | 'abort' | 'settle' | 'release'}`
    | `signal:${'SIGTERM' | 'SIGKILL'}`
    | `${StdStream}:${'read' | 'cancel' | 'settle' | 'release'}`;

  /** One underlying capture failure with every causal phase that observed it. */
  export type CaptureFailure = {
    readonly phases: readonly CaptureFailurePhase[];
    readonly error: unknown;
  };

  /** Capture result for a child process that exited before timeout/cancellation. */
  export type CaptureExitedOutput = CaptureBaseOutput & {
    readonly outcome: 'exited';
    readonly status: Deno.CommandStatus;
    readonly code: number;
    readonly success: boolean;
    readonly signal: Deno.Signal | null;
    readonly termination: CaptureNoTermination;
  };

  /** Capture stopped by its execution timeout; the child may already have exited. */
  export type CaptureTimedOutOutput = CaptureBaseOutput & {
    readonly outcome: 'timed-out';
    readonly status: Deno.CommandStatus | null;
    readonly code: number | null;
    readonly success: false;
    readonly signal: Deno.Signal | null;
    readonly termination: CaptureTermination<'timeout'>;
  };

  /** Capture stopped by cancellation; the child may already have exited. */
  export type CaptureCancelledOutput = CaptureBaseOutput & {
    readonly outcome: 'cancelled';
    readonly status: Deno.CommandStatus | null;
    readonly code: number | null;
    readonly success: false;
    readonly signal: Deno.Signal | null;
    readonly termination: CaptureTermination<'cancelled'>;
  };

  /** Capture result for a post-spawn execution or cleanup failure. */
  export type CaptureFailedOutput = CaptureBaseOutput & {
    readonly outcome: 'failed';
    readonly status: Deno.CommandStatus | null;
    readonly code: number | null;
    readonly success: false;
    readonly signal: Deno.Signal | null;
    readonly termination: {
      readonly reason: 'failure' | 'timeout' | 'cancelled';
      readonly actions: readonly t.Process.Terminate.Action[];
      readonly forceTimedOut: boolean;
    };
    readonly failures: readonly CaptureFailure[];
    readonly error: unknown;
  };

  /** Capture result for command construction/spawn substrate failures. */
  export type CaptureFailedToStartOutput = CaptureBaseOutput & {
    readonly outcome: 'failed-to-start';
    readonly status: null;
    readonly code: null;
    readonly success: false;
    readonly signal: null;
    readonly termination: CaptureNoTermination;
    readonly error: unknown;
  };

  /** Arguments passed to the `Process.spawn` method. */
  export type SpawnArgs = t.Process.InvokeArgs & {
    until?: t.UntilInput;

    /**
     * The flag used in the child process to signal "ready" and cause
     * the `whenReady` promise to resolve. When omitted readiness is
     * signalled immediately on first StdOut.
     *
     * This is useful, for example, when a child-process is starting up an HTTP server,
     * and you need a reliable way to signal back to the host when it is ready
     * to recieve inbound requests.
     *
     * @example
     * When using `readySignal` emit the signal to the console within
     * the spawned child process:
     *
     * ```ts
     * const readySignal = Process.readyToken;
     * const cmd = `console.log("${readySignal}");`;
     * const handle = Process.spawn({ args: ['eval', cmd], readySignal });
     *
     * await handle.whenReady();
     * ```
     */
    readySignal?: string | t.Process.ReadySignalFilter;
  };

  /** A function that determines if a process/stdio event is a "ready" signal. */
  export type ReadySignalFilter = (e: t.Process.Event) => boolean;

  /**
   * The output from the `Process.spawn` command that represents
   * a running child-process.
   *
   * Disposal terminates only the capability-bearing child acquired by `Process.spawn`; it does not
   * require ambient authority to signal arbitrary PIDs. It settles owned status and output streams
   * within one 8000ms aggregate cleanup budget and rejects when cleanup cannot complete truthfully.
   * After terminal settlement, the handle releases its internal references to the owned child,
   * status operation, readers, streams, and pumps. Child exit or a terminal status/stream failure
   * requests the same idempotent lifecycle disposal.
   */
  export type Handle = t.LifecycleAsync & {
    /** Child process ID. */
    readonly pid: number;
    /**
     * Stream of stdout/stderr events emitted by the child.
     * Completes after owned status and output streams settle, or after their bounded settlement
     * attempt records a cleanup failure. Rejected cleanup still completes this terminal surface.
     */
    readonly $: t.Observable<t.Process.Event>;
    /** Runtime readiness flags. */
    readonly is: { readonly ready: boolean };
    /**
     * Resolves on readiness; rejects on post-acquisition setup failure or pre-readiness exit.
     * A throwing handler rejects this call and requests shared lifecycle disposal, including when
     * the child was already ready before the handler was supplied.
     */
    whenReady(fn?: ReadyHandler): Promise<t.Process.Handle>;
    /** Register a stdout handler retained through bounded cleanup until `$` completes. */
    onStdOut(fn: t.Process.EventHandler): t.Process.Handle;
    /** Register a stderr handler retained through bounded cleanup until `$` completes. */
    onStdErr(fn: t.Process.EventHandler): t.Process.Handle;
  };

  /** Handler for the `Process.whenReady` method. */
  export type ReadyHandler = (e: ReadyHandlerArgs) => void;

  /** Arguments passed to the `Process.whenReady` method. */
  export type ReadyHandlerArgs = {
    readonly pid: number;
    readonly cmd: string;
    toString(): string;
  };

  /** A shell command ("sh"). */
  export type Shell = {
    readonly path: string;
    run(...args: string[]): Promise<t.Process.Output>;
  };

  /** Options passed to the `Process.sh` method. */
  export type ShellOptions = {
    readonly args?: string[];
    readonly silent?: boolean;
    readonly path?: string;

    /**
     * strict (default: true)
     * - When true, prepends `set -e` to the shell script so the shell exits on the
     *   first failing command. This does NOT treat non-empty stderr as failure.
     * - When false, `set -e` is not added.
     */
    readonly strict?: boolean;
  };

  /** Command output with lazy decoded text. */
  export type Output = {
    readonly code: number;
    readonly success: boolean;
    readonly signal: Deno.Signal | null;
    readonly stdout: Uint8Array;
    readonly stderr: Uint8Array;
    readonly text: { readonly stdout: string; readonly stderr: string };
    toString(): string;
  };

  /**
   * Exit status from an inherited-stdio process.
   * NB: stdout/stderr are not captured when stdio is inherited.
   */
  export type InheritOutput = {
    readonly code: number;
    readonly success: boolean;
    readonly signal: Deno.Signal | null;
  };

  /** Handles events on a process. */
  export type EventHandler = (e: t.Process.Event) => void;

  /** Event fired when data is emitted by the process. */
  export type Event = {
    readonly source: t.Process.StdStream;
    readonly data: Uint8Array;
    toString(): string;
  };

  /**
   * Environment values passed through to a child process.
   *
   * This remains an open string map, but a small number of keys have
   * repo-level semantics and are documented here to prevent drift.
   */
  export type Env = Record<string, string> & {
    /**
     * Pseudo-standard tooling convention for the initiating terminal cwd.
     *
     * Not a Unix/POSIX env var.
     * Consumed by `Fs.cwd('terminal')` to preserve the caller's original
     * terminal directory across delegated child-process launches.
     */
    INIT_CWD?: t.StringDir;
  };
}
