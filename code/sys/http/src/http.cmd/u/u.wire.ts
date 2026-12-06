import type { t } from '../common.ts';

/** Build a Cmd result wire envelope from a request envelope. */
export function cmdResult(
  request: t.Cmd.Wire.Request,
  ns: t.Cmd.Namespace | undefined,
  value: { readonly payload?: unknown; readonly error?: string },
): t.Cmd.Wire.Result {
  const { id, name } = request;
  const result: t.Mutable<t.Cmd.Wire.Result> = { kind: 'cmd:result', id, name };
  if (ns !== undefined) result.ns = ns;
  if (value.payload !== undefined) result.payload = value.payload;
  if (value.error !== undefined) result.error = value.error;
  return result;
}
