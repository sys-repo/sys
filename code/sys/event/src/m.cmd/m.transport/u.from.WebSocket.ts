import { Is, Json, type t } from '../common.ts';
import { CmdIs } from '../m/m.Is.ts';

/**
 * Adapt a WebSocket into a Cmd endpoint using JSON-encoded messages.
 *
 * Outbound messages are sent with `Json.stringify`, and inbound messages are
 * parsed with `Json.safeParse` when possible. Parsed values are delivered to
 * listeners as `MessageEvent` instances carrying the decoded `data`.
 * If a result has valid envelope metadata but cannot be encoded, send a correlated error.
 * Socket sends are never retried.
 */
export function fromWebSocket(ws: WebSocket): t.Cmd.Endpoint {
  const listeners = new Set<(event: MessageEvent) => void>();

  ws.onmessage = (ev) => {
    let data: unknown = ev.data;
    const parsed = Json.safeParse<unknown>(String(ev.data));
    if (parsed.ok) data = parsed.data;

    const message = new MessageEvent('message', { data });
    for (const fn of listeners) fn(message);
  };

  type H = (event: MessageEvent) => void;
  return {
    postMessage: (data: unknown) => ws.send(encodeFrame(data)),
    addEventListener: (_type: 'message', handler: H) => listeners.add(handler),
    removeEventListener: (_type: 'message', handler: H) => listeners.delete(handler),
    start() {
      // No-op: WebSocket is already active once open. Included for Cmd endpoint shape.
    },
    close() {
      ws.close();
    },
  };
}

function encodeFrame(data: unknown): string {
  try {
    return Json.stringify(data);
  } catch (cause) {
    const result = resultMetadata(data);
    if (!result) throw cause;
    const { kind, id, name, ns } = result;
    const failure: t.Mutable<t.Cmd.Wire.Result> = {
      kind,
      id,
      name,
      error: 'Command result is not JSON data.',
    };
    if (ns !== undefined) failure.ns = ns;
    return Json.stringify(failure);
  }
}

/** Validate the original envelope without reading its payload or invoking its getters. */
function resultMetadata(data: unknown): t.Cmd.Wire.Result | undefined {
  if (!Is.record(data)) return;
  const proto = Object.getPrototypeOf(data);
  if (proto !== null && proto !== Object.prototype) return;

  const metadata: Record<string, unknown> = Object.create(null);
  for (const key of ['kind', 'id', 'name', 'ns', 'error']) {
    const descriptor = Object.getOwnPropertyDescriptor(data, key);
    if (!descriptor) {
      if (key in data) return;
      continue;
    }
    if (!descriptor.enumerable || !Object.hasOwn(descriptor, 'value')) return;
    metadata[key] = descriptor.value;
  }
  if (CmdIs.response(metadata)) return metadata;
}
