import { D, Fs, HttpServer, Obj, Path, pkg, type t } from '../common.ts';
import { loadConfig } from '../u.config/u.doc.ts';
import { HttpProxyResolver } from './m.Resolver.ts';

/**
 * Create the ordinary proxy application without acquiring a listener.
 */
export const create: t.HttpProxy.Lib['create'] = (options = {}) =>
  createProxyApp(HttpProxyResolver(wrangle.config(options)));

/** Prepare one routing snapshot for all listeners owned by an endpoint. */
export async function prepareProxy(
  input: t.HttpProxy.StartArgs,
  context: string,
  { inheritYamlReservations = false }: { inheritYamlReservations?: boolean } = {},
) {
  const path = input.paths?.config ? wrangle.configPath(input) : undefined;
  const doc = path ? await loadConfig(path, context) : undefined;
  const args = { ...doc, ...input };
  if (inheritYamlReservations && doc) {
    if (args.mounts === undefined) args.mounts = doc.mounts;
    if (args.exactRoutes === undefined) args.exactRoutes = doc.exactRoutes;
  }
  const config = wrangle.config(args);
  const resolver = HttpProxyResolver(config);
  const options = {
    hostname: args.hostname as t.StringHostname | undefined,
    port: (input.port ?? doc?.port ?? D.port) as t.PortNumber,
    strictPort: input.strictPort ?? doc?.strictPort,
    pkg,
    name: args.name,
    status: {
      kind: 'proxy',
      config: path,
      urlPaths: wrangle.urlPaths(config),
      details: wrangle.details(args.info),
    },
    silent: args.silent,
    keyboard: args.keyboard,
    until: args.until,
  } satisfies t.HttpServer.Start.Options;
  return { resolver, config, options };
}

/** Both ingress policies resolve against the same route table before making a dispatch decision. */
export function createProxyApp(resolver: t.HttpProxy.Routing.Resolver, lan?: URL): t.HttpProxy.App {
  const app = HttpServer.create({ pkg, static: false, cors: false });

  app.all('*', async (c) => {
    const request = c.req.raw;
    const url = new URL(request.url);
    const { pathname, search } = url;
    if (lan) {
      const host = request.headers.get('host');
      const matchesHost = host === lan.host || (lan.port === '' && host === `${lan.hostname}:80`);
      if (!matchesHost || url.origin !== lan.origin) return c.text('Misdirected Request', 421);
      if (!BODYLESS_METHODS.has(request.method)) {
        return c.text('Method Not Allowed', 405, { allow: 'GET, HEAD' });
      }
      if (
        request.headers.has('upgrade') || connectionHeaders(request.headers).includes('upgrade')
      ) {
        return c.text('Upgrade Not Supported', 400);
      }
    }

    const route = resolver(pathname, request.method);
    if (lan && route.kind !== 'root') return c.notFound();
    if (route.kind === 'none') return c.notFound();
    if (route.kind === 'redirect') return c.redirect(`${route.location}${search}`, 308);
    if (route.kind === 'method-not-allowed') {
      return c.text('Method Not Allowed', 405, { allow: route.allow });
    }

    const upstream = `${route.upstream}${search}`;
    try {
      const headers = wrangle.headers(request.headers);
      if (route.kind === 'root' && (lan || route.stripAuthorization)) {
        headers.delete('authorization');
      }
      if (lan) headers.delete('cookie');
      const response = await fetch(wrangle.request(request, upstream, headers));
      if (route.kind === 'exact') return response;

      const context = { request, pathname, upstream, routeKind: route.kind };
      const transformed = await applyResponseTransform(response, context, route.response);
      const result = applyResponseHeaders(transformed, route.response?.headers);
      return lan ? removeResponseHeader(result, 'set-cookie') : result;
    } catch {
      return c.text('Bad Gateway', 502);
    }
  });
  return app;
}

/**
 * Helpers:
 */

function applyResponseHeaders(response: Response, headers?: HeadersInit): Response {
  if (!headers) return response;

  const nextHeaders = new Headers(response.headers);
  new Headers(headers).forEach((value, key) => nextHeaders.set(key, value));

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: nextHeaders,
  });
}

async function applyResponseTransform(
  response: Response,
  context: t.HttpProxy.Response.TransformContext,
  config?: t.HttpProxy.Response.Config,
): Promise<Response> {
  if (!config?.transform) return response;
  const transformed = await config.transform(response, context);
  // A transformed body invalidates inherited content-length; strip it so runtime framing remains truthful.
  return removeResponseHeader(transformed, 'content-length');
}

function removeResponseHeader(response: Response, name: string): Response {
  if (!response.headers.has(name)) return response;

  const headers = new Headers(response.headers);
  headers.delete(name);

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

const BODYLESS_METHODS = new Set(['GET', 'HEAD']);
const FORWARDED_HEADER_DENYLIST = [
  'connection',
  'host',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
];

function connectionHeaders(headers: Headers) {
  return headers.get('connection')?.split(',').map((value) => value.trim().toLowerCase()) ?? [];
}

const wrangle = {
  configPath(args: t.HttpProxy.StartArgs): t.StringPath {
    const path = args.paths?.config;
    if (!path) throw new Error('HttpProxy.start: missing config path.');
    if (Path.Is.absolute(path)) return Path.normalize(path) as t.StringPath;
    const cwd = args.cwd ? Fs.resolve(args.cwd) : Fs.cwd('process');
    return Path.resolve(cwd, path) as t.StringPath;
  },

  config(options: t.HttpProxy.CreateOptions): t.HttpProxy.Routing.Config {
    const { config, root, mounts, exactRoutes } = options;
    if (config && (root || mounts || exactRoutes !== undefined)) {
      const msg = 'HttpProxy: use either config or lifecycle root/mounts/exactRoutes, not both';
      throw new Error(msg);
    }
    if (config) return config;

    return {
      root: root
        ? { upstream: root.target, stripAuthorization: root.stripAuthorization }
        : undefined,
      mounts: mounts?.map((mount) => ({ mountPath: mount.path, upstream: mount.target })),
      exactRoutes,
    };
  },

  request(source: Request, upstream: t.StringUrl, headers: Headers): Request {
    const method = source.method.toUpperCase();
    const init: RequestInit = { method: source.method, headers, redirect: 'manual' };

    if (!BODYLESS_METHODS.has(method) && source.body) {
      init.body = source.body;
      (init as RequestInit & { duplex?: 'half' }).duplex = 'half';
    }

    return new Request(upstream, init);
  },

  headers(source: Headers): Headers {
    const headers = new Headers(source);
    [...FORWARDED_HEADER_DENYLIST, ...connectionHeaders(headers)]
      .filter(Boolean)
      .forEach((header) => headers.delete(header));

    return headers;
  },

  urlPaths(config: t.HttpProxy.Routing.Config): readonly t.HttpServer.Status.UrlPath[] {
    const paths: t.HttpServer.Status.UrlPath[] = [];
    if (config.root) paths.push({ label: 'root', path: '/' as t.StringUrlRoute });
    for (const mount of config.mounts ?? []) {
      paths.push({ label: wrangle.infoLabel(mount.mountPath), path: mount.mountPath });
    }
    for (const { method, path } of config.exactRoutes ?? []) {
      paths.push({ label: method, path });
    }
    return paths.length > 0 ? paths : ['/'] as const;
  },

  details(info: Record<string, string> | undefined): readonly t.Service.Detail[] {
    return Obj.entries(info ?? {}).map(([label, value]) => ({ label, value }));
  },

  infoLabel(path: string): string {
    const label = path.replace(/^\/+|\/+$/g, '').replace(/\//g, '.');
    return label ? `route.${label}` : 'root';
  },
} as const;
