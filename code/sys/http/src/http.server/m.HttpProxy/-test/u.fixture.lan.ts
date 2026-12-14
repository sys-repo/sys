import { Fs, type t, Testing, Yaml } from '../../../-test.ts';
import type { startLanWith } from '../m/m.HttpProxyLan.ts';

export const PRIMARY = '127.0.0.1';
export const LAN = '192.168.19.42';
export const TEST_LAN = '::1';
export const INTERFACE = 'test-en0';
export type Dependencies = Parameters<typeof startLanWith>[0];

export function interfaceAddress(
  address = LAN,
  name = INTERFACE,
  family: 'IPv4' | 'IPv6' = 'IPv4',
) {
  return {
    name,
    address,
    family,
    netmask: '255.255.255.0',
    scopeid: null,
    cidr: `${address}/24`,
    mac: '00:00:00:00:00:00',
  };
}

/** Use only loopback sockets, even if a regression requests a wildcard. */
export const testBind: Dependencies['bind'] = (options, handler) => {
  const requested = options.hostname;
  if (requested !== PRIMARY && requested !== LAN) {
    throw new Error(`Unexpected test bind address: ${requested}`);
  }
  const hostname = requested === LAN ? TEST_LAN : PRIMARY;
  return Deno.serve({ ...options, hostname }, handler);
};

/** Find a candidate on the primary address; this does not reserve either socket. */
export function availablePort() {
  using listener = Deno.listen({ hostname: PRIMARY, port: 0 });
  return listener.addr.port;
}

export async function lanConfig(overrides: Partial<t.HttpProxy.Config.Doc> = {}) {
  const fs = await Testing.dir('HttpProxy.lan');
  const config = fs.join('proxy.yaml');
  const port = overrides.port ?? availablePort();
  const doc = Yaml.stringify({
    name: 'proxy',
    hostname: PRIMARY,
    strictPort: true,
    root: { target: 'http://127.0.0.1:4040/' },
    mounts: [],
    ...overrides,
    port,
  });
  if (doc.error) throw doc.error;
  await Fs.write(config, doc.data ?? '');
  return { port, input: { interface: INTERFACE, cwd: fs.dir, paths: { config }, silent: true } };
}
