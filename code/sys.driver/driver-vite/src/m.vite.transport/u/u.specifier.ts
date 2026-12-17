import { Path, type t } from '../common.ts';

const DENO = '\0deno';
const DENO_RELATIVE = '\0deno-relative';
const RELATIVE_REQUEST = /^\.{1,2}\//;
const LOCAL_LOADERS: readonly t.DenoLoader[] = ['JSX', 'JavaScript', 'Json', 'TSX', 'TypeScript'];

/**
 * Admit a local, unqueried transport identity for exact workspace-target comparison.
 * Remote requests can carry local cache paths: those are not workspace identities.
 * Validate before parsing; the general transport parser assumes a trusted producer.
 */
export function localPathFromDenoSpecifier(value: string): string | undefined {
  const spec = unwrapViteId(value);
  if (!isDenoSpecifier(spec)) return;
  const fields = spec.split('::');
  if (fields.length !== 4) return;
  const [kind, loader, id, resolved] = fields;
  const request = decodeRequest(kind, id);
  if (!LOCAL_LOADERS.some((item) => item === loader)) return;
  if (!request || !resolved || /[?#\0]/.test(request + resolved)) return;
  if (!Path.Is.absolute(resolved)) return;

  const hasScheme = /^[a-z][a-z\d+.-]*:/i.test(request);
  const isLocalFileUrl = /^file:\/\/(?:\/|localhost\/)/i.test(request);
  if (hasScheme && !Path.Is.absolute(request) && !isLocalFileUrl) return;
  return Path.normalize(resolved);
}

export function isDenoSpecifier(str: string) {
  return str.startsWith(`${DENO}::`) || str.startsWith(`${DENO_RELATIVE}::`);
}

export function toDenoSpecifier(loader: string, id: string, resolved: string) {
  return `${DENO}::${loader}::${repairConcreteRemoteAuthorityDelimiter(id)}::${resolved}`;
}

/** Keep relative request segments opaque when Vite wraps the ID in a browser URL. */
export function toBrowserSafeDenoSpecifier(spec: string) {
  if (!spec.startsWith(`${DENO}::`)) return spec;
  const fields = spec.split('::');
  if (fields.length !== 4) return spec;
  const [, loader, request, resolved] = fields;
  if (!RELATIVE_REQUEST.test(request)) return spec;
  const encoded = new TextEncoder().encode(request).toHex();
  return `${DENO_RELATIVE}::${loader}::${encoded}::${resolved}`;
}

export function parseDenoSpecifier(spec: string) {
  const [kind, loader, request, resolvedPath] = spec.split('::');
  const id = decodeRequest(kind, request);
  if (id === undefined) throw new TypeError('Invalid relative Deno module request.');
  const resolved = isConcreteRemoteSpecifier(resolvedPath)
    ? canonicalRemoteSpecifier(resolvedPath)
    : Path.normalize(resolvedPath);
  return {
    loader,
    id: repairConcreteRemoteAuthorityDelimiter(id),
    resolved,
  };
}

export function unwrapViteId(id: string) {
  return id.startsWith('/@id/') ? id.slice('/@id/'.length).replace('__x00__', '\0') : id;
}

export function repairConcreteRemoteAuthorityDelimiter(value: string) {
  return value.replace(/^(https?):\/(?!\/)/i, '$1://');
}

export function canonicalRemoteSpecifier(value: string) {
  if (value.startsWith('jsr:')) return value;
  if (!/^(https?:\/\/|https?:\/)/i.test(value)) return value;

  const repaired = repairConcreteRemoteAuthorityDelimiter(value);
  const url = new URL(repaired);
  url.protocol = url.protocol.toLowerCase();
  url.hostname = url.hostname.toLowerCase();
  if (url.pathname.length > 1 && url.pathname.endsWith('/')) {
    url.pathname = url.pathname.slice(0, -1);
  }
  return url.toString();
}

function decodeRequest(kind: string, request: string) {
  if (kind !== DENO_RELATIVE) return request;
  if (!/^(?:[0-9a-f]{2})+$/.test(request)) return;
  const decoded = new TextDecoder().decode(Uint8Array.fromHex(request));
  return RELATIVE_REQUEST.test(decoded) ? decoded : undefined;
}

function isConcreteRemoteSpecifier(value: string) {
  return /^(https?:\/\/|https?:\/)/i.test(value);
}
