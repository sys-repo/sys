import { HttpServer, type t } from '../common.ts';
import { Config } from './m.Config.ts';
import { Lan } from './m.HttpProxyLan.ts';
import { Mount } from './m.Mount.ts';
import { Root } from './m.Root.ts';
import { create, createProxyApp, prepareProxy } from './u.proxy.ts';

/**
 * Reverse proxy with single-listener startup and opt-in LAN root sharing.
 */
export const HttpProxy: t.HttpProxy.Lib = Object.freeze({
  create,
  async start(input = {}) {
    const { resolver, options } = await prepareProxy(input, 'HttpProxy.start');
    return HttpServer.start(createProxyApp(resolver), options);
  },
  Lan,
  Config,
  Root,
  Mount,
});
