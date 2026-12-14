import { Net } from '../common.ts';

/** Require one distinct, currently assigned private IPv4 address on the selected interface. */
export function selectLanAddress(name: string, list: ReturnType<typeof Deno.networkInterfaces>) {
  const ips = new Set<string>();
  for (const { name: iface, family, address } of list) {
    if (iface === name && family === 'IPv4' && Net.Is.privateIPv4(address)) ips.add(address);
  }
  const [address] = ips;
  if (ips.size === 1) return address;
  const reason = ips.size === 0
    ? 'no assigned RFC 1918 IPv4 address'
    : `multiple assigned RFC 1918 IPv4 addresses (${[...ips].join(', ')})`;
  throw new Error(`HttpProxy.Lan.start: interface '${name}' has ${reason}.`);
}
