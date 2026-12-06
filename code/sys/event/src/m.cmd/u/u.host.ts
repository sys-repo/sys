import { Is, Rx, type t } from './common.ts';
import { exposedError } from '../m/m.Error.ts';
import { CmdIs } from '../m/m.Is.ts';
import { sameNamespace } from './u.namespace.ts';

type HostRuntimeOptions = t.Cmd.Host.Options & {
  readonly ns?: t.Cmd.Namespace;
};

type ActiveRequest = {
  readonly name: t.Cmd.Name;
  readonly controller: AbortController;
};

/**
 * Create a command host bound to the given endpoint.
 */
export function makeHost<
  N extends string,
  P extends t.Cmd.Payload.Map<N>,
  R extends t.Cmd.Result.Map<N>,
  E extends t.Cmd.Event.Map<N> = t.Cmd.Event.Map<N>,
>(
  endpoint: t.Cmd.Endpoint,
  handlers: t.Cmd.Handler.Map<N, P, R, E>,
  opts: HostRuntimeOptions = {},
): t.Cmd.Host.Handle {
  const { ns, closeEndpoint = false } = opts;
  const namespace = ns === undefined ? {} : { ns };
  const life = Rx.lifecycle();
  const active = new Map<t.Cmd.ReqId, ActiveRequest>();

  const onMessage = async (event: MessageEvent) => {
    const msg = event.data;

    if (CmdIs.cancel(msg)) {
      if (!sameNamespace(msg.ns, ns)) return;
      cancelActive(msg.id, msg.reason);
      return;
    }

    if (!CmdIs.request(msg)) return;
    if (!sameNamespace(msg.ns, ns)) return;

    const id = msg.id;
    const name = msg.name as N;
    const handler = handlers[name];
    const controller = new AbortController();
    active.set(id, { name, controller });

    let payload: unknown;
    let error: string | undefined;
    let errorCause: t.Cmd.Error.Detail | undefined;

    try {
      if (!handler) throw new Error(`No handler registered for command "${name}".`);

      const ctx: t.Cmd.Handler.Context<N, E, N> = {
        id,
        name,
        ns,
        signal: controller.signal,
        emit(event) {
          if (controller.signal.aborted) return;
          if (active.get(id)?.controller !== controller) return;

          const msg: t.Mutable<t.Cmd.Wire.Event> = { kind: 'cmd:event', id, name, ...namespace };
          if (event !== undefined) msg.payload = event;
          endpoint.postMessage(msg);
        },
      };

      payload = await handler(msg.payload as P[N], ctx);
    } catch (err) {
      errorCause = exposedError(err);
      error = errorCause?.message ?? failureMessage(err);
    }

    const current = active.get(id);
    active.delete(id);

    if (controller.signal.aborted || current?.controller !== controller) return;

    const envelope: t.Mutable<t.Cmd.Wire.Result> = { kind: 'cmd:result', id, name, ...namespace };
    if (payload !== undefined) envelope.payload = payload;
    if (error !== undefined) envelope.error = error;
    if (errorCause !== undefined) envelope.errorCause = errorCause;
    endpoint.postMessage(envelope);
  };

  /**
   * Lifecycle:
   */
  function teardown() {
    endpoint.removeEventListener('message', onMessage);

    for (const [id, item] of active.entries()) {
      active.delete(id);
      postHostDisposed(id, item.name);
      item.controller.abort('host-disposed');
    }

    if (closeEndpoint) endpoint.close?.();
  }

  /**
   * API:
   */
  endpoint.addEventListener('message', onMessage);
  endpoint.start?.();
  life.dispose$.subscribe(teardown);
  return Rx.toLifecycle<t.Cmd.Host.Handle>(life, {});

  /**
   * Helpers:
   */
  function cancelActive(id: t.Cmd.ReqId, reason?: string) {
    const item = active.get(id);
    if (!item) return;

    active.delete(id);
    item.controller.abort(reason ?? 'cancelled');
  }

  function postHostDisposed(id: t.Cmd.ReqId, name: t.Cmd.Name) {
    const envelope: t.Cmd.Wire.Result = {
      kind: 'cmd:result',
      ...namespace,
      id,
      name,
      error: 'Command host disposed before response was sent.',
    };

    try {
      endpoint.postMessage(envelope);
    } catch {
      // Host disposal is terminal locally; remote settlement is best-effort if transport is failing.
    }
  }
}

/** Extract a failure string without letting property access or coercion escape the host. */
function failureMessage(error: unknown): string {
  try {
    if (Is.record(error)) {
      // Read once: a getter may change between validation and return.
      const message = error.message;
      if (Is.str(message)) return message;
    }
    return String(error);
  } catch {
    return 'Command handler failed.';
  }
}
