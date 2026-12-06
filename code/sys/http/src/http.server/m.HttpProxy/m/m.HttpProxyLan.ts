import { printWithOrigin } from '../../m.HttpServer/u.print/u.print.ts';
import { bindKeyboard } from '../../m.HttpServer/u/u.keyboard.ts';
import { listenerOrigin } from '../../m.HttpServer/u/u.origin.ts';
import { statusUrls } from '../../m.HttpServer/u/u.status.url.ts';
import { Cli, D, Dispose, Err, Is, Net, type t } from '../common.ts';
import { selectLanAddress } from './u.lan.address.ts';
import { createProxyApp, prepareProxy } from './u.proxy.ts';

type Child = Pick<Deno.HttpServer<Deno.NetAddr>, 'addr' | 'finished' | 'shutdown'>;
type Ingress = 'loopback' | 'LAN';
type Keyboard = {
  readonly bind: typeof bindKeyboard;
  readonly shutdown: typeof Cli.Keyboard.shutdown;
};
type Dependencies = {
  readonly interfaces: typeof Deno.networkInterfaces;
  readonly bind: (options: Deno.ServeTcpOptions, handler: Deno.ServeHandler) => Child;
  readonly keyboard?: Keyboard;
};
const KEYBOARD: Keyboard = { bind: bindKeyboard, shutdown: Cli.Keyboard.shutdown };
const DEPS: Dependencies = {
  interfaces: () => Deno.networkInterfaces(),
  bind: (options, handler) => Deno.serve(options, handler),
};

/**
 * Serve the full proxy on loopback and its root on one selected LAN interface.
 */
export const Lan: t.HttpProxy.Lan.Lib = Object.freeze({
  start: (input) => startLanWith(DEPS, input),
});

/** Package-internal seams for interface facts, listener acquisition, and terminal input. */
export async function startLanWith(deps: Dependencies, input: t.HttpProxy.Lan.StartArgs) {
  const iface = input?.interface;
  if (!Is.str(iface) || !iface.trim() || iface !== iface.trim()) {
    throw new Error('HttpProxy.Lan.start: expected a non-empty interface name.');
  }
  // Observe even a non-replaying lifetime before config I/O; the signal carries it into the owner.
  const lifetime = Dispose.abortable(input.until);
  const { signal } = lifetime;
  try {
    const args = { ...input, interface: iface, until: signal };
    await Promise.resolve(); // Let already-disposed lifetimes publish their cancellation.
    signal.throwIfAborted();
    const service = await startProxy(deps, args, signal);
    const release = () => lifetime.dispose();
    void service.finished.then(release, release);
    return service;
  } catch (cause) {
    lifetime.dispose();
    throw cause;
  }
}

async function startProxy(
  deps: Dependencies,
  input: t.HttpProxy.Lan.StartArgs,
  signal: AbortSignal,
) {
  const { resolver, config, options } = await prepareProxy(input, 'HttpProxy.Lan.start', {
    inheritYamlReservations: true,
  });
  signal.throwIfAborted();
  const hostname = options.hostname ?? D.hostname;
  const { port } = options;
  if (hostname !== D.hostname && hostname !== '::1') {
    const msg = 'HttpProxy.Lan.start: LAN sharing requires a numeric loopback primary listener.';
    throw new Error(msg);
  }
  if (options.strictPort !== true || !Net.Port.isFixed(port)) {
    throw new Error('HttpProxy.Lan.start: LAN sharing requires a strict, nonzero listener port.');
  }
  if (!config.root) throw new Error('HttpProxy.Lan.start: LAN sharing requires a proxy root.');

  const address = selectLanAddress(input.interface, deps.interfaces());
  const lan = new URL(`http://${address}:${port}/`);
  const local = createProxyApp(resolver);
  return await startPair(deps, { ...options, hostname }, local, createProxyApp(resolver, lan), lan);
}

async function startPair(
  deps: Dependencies,
  options: Awaited<ReturnType<typeof prepareProxy>>['options'] & { hostname: t.StringHostname },
  local: t.HttpProxy.App,
  remote: t.HttpProxy.App,
  lan: URL,
): Promise<t.HttpProxy.Lan.Started> {
  const { hostname, port, pkg, name } = options;
  const keys = deps.keyboard ?? KEYBOARD;
  const origin = listenerOrigin({ hostname, port });
  const details = [{ label: 'lan', value: lan.href }, ...options.status.details];
  const status = { ...options.status, details };
  const urls = statusUrls(origin, status.urlPaths);
  const children: Child[] = [];
  const completion = Promise.withResolvers<void>();
  // Startup can fail before a caller receives the handle and can observe `finished`.
  void completion.promise.catch(() => undefined);
  let keyboard: ReturnType<typeof bindKeyboard>;
  let stopping: { reason: unknown } | undefined;
  let failed: { error: Error; rejected: boolean; cause: unknown } | undefined;
  let state: t.Service.State = 'ready';
  let error: t.StdError | undefined;

  const life = Dispose.lifecycleAsync(options.until, async ({ reason }) => {
    stopping = { reason };
    state = 'stopping';
    // A synchronous cancellation during bind must not miss the child being acquired.
    await Promise.resolve();
    const outcomes = await Promise.allSettled([
      ...children.flatMap((child) => [settle(() => child.shutdown()), child.finished]),
      settle(() => keyboard && shutdownKeyboard(keys, keyboard)),
    ]);
    const errors: unknown[] = failed ? [failed.error] : [];
    for (const outcome of outcomes) {
      if (outcome.status !== 'rejected') continue;
      if (failed?.rejected && Object.is(outcome.reason, failed.cause)) continue;
      if (!errors.some((error) => Object.is(error, outcome.reason))) errors.push(outcome.reason);
    }
    if (errors.length > 0) {
      const message = failed?.error.message ?? 'HttpProxy.Lan.start: listener shutdown failed.';
      const cause = errors.length === 1
        ? errors[0]
        : new AggregateError(errors, message, { cause: errors[0] });
      state = 'error';
      error = statusError(cause);
      completion.reject(cause);
      throw cause;
    }
    state = 'stopped';
    completion.resolve();
  });

  function checkStartup() {
    if (!stopping) return;
    if (stopping.reason !== undefined) throw stopping.reason;
    throw new Error('HttpProxy.Lan.start: startup cancelled.');
  }

  function acquire(ingress: Ingress, hostname: string, app: t.HttpProxy.App) {
    let child: Child;
    try {
      child = deps.bind({ hostname, port, onListen() {} }, app.fetch);
    } catch (cause) {
      const msg = `HttpProxy.Lan.start: ${ingress} bind failed on ${hostname}:${port}.`;
      throw new Error(msg, { cause });
    }
    children.push(child);
    const stopped = (rejected: boolean, cause?: unknown) => {
      if (stopping) return;
      const message = `HttpProxy.Lan.start: ${ingress} listener stopped unexpectedly.`;
      const error = new Error(message, { cause });
      failed = { error, rejected, cause };
      void life.dispose(error).catch(() => undefined);
    };
    void child.finished.then(() => stopped(false), (cause) => stopped(true, cause));
    return child;
  }

  try {
    await Promise.resolve(); // Honor an already-settled external lifetime before binding.
    checkStartup();
    const primary = acquire('loopback', hostname, local);
    await Promise.resolve();
    checkStartup();
    acquire('LAN', lan.hostname, remote);
    await Promise.resolve();
    checkStartup();

    const keyOptions = options.keyboard === true ? {} : options.keyboard || undefined;
    if (keyOptions) {
      keyboard = keys.bind({
        port,
        url: urls[0]?.href ?? origin,
        exit: keyOptions.exit ?? false,
        print: false,
        dispose: () => life.dispose('keyboard'),
      });
      const quit = () => void life.dispose('keyboard.finished').catch(() => undefined);
      void keyboard?.finished.then(quit, quit);
    }
    checkStartup();
    if (!options.silent) {
      const hints = keyboard && keyOptions?.print !== false
        ? { open: 'O', quit: 'Ctrl+C or Q' }
        : undefined;
      printWithOrigin({ addr: primary.addr, pkg, name, status, keyboard: hints }, origin);
    }

    return Object.assign(life, {
      close: life.dispose,
      finished: completion.promise,
      status: (): t.Service.Status => ({
        state,
        kind: status.kind,
        ...(status.config ? { config: status.config } : {}),
        ...(name ? { name } : {}),
        urls,
        details,
        ...(error ? { error } : {}),
      }),
    });
  } catch (cause) {
    try {
      await life.dispose(cause);
    } catch (cleanup) {
      if (!Object.is(cause, cleanup)) {
        const msg = 'HttpProxy.Lan.start: startup and cleanup failed.';
        throw new AggregateError([cause, cleanup], msg, { cause });
      }
    }
    throw cause;
  }
}

async function shutdownKeyboard(keys: Keyboard, handle: t.Cli.Keyboard.Bind.Handle) {
  try {
    await keys.shutdown(handle);
  } catch (cause) {
    if (handle.releaseFailure) {
      // Retrying joins a new release attempt, but may still reject with the original failure.
      try {
        await keys.shutdown(handle);
      } catch (retry) {
        if (!Object.is(cause, retry)) {
          const message = 'HttpProxy.Lan.start: keyboard shutdown failed.';
          throw new AggregateError([cause, retry], message, { cause });
        }
      }
    }
    throw cause;
  }
}

async function settle(run: () => unknown) {
  await run();
}

function statusError(cause: unknown): t.StdError {
  try {
    return Err.std(cause);
  } catch {
    return { name: 'Error', message: 'HttpProxy.Lan.start: listener shutdown failed.' };
  }
}
