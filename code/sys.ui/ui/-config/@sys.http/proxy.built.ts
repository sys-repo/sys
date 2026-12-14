import type { Cell } from '@sys/cell/t';
import { HttpProxy } from '@sys/http/server/proxy';

/** Share only the built proxy's root on the dev Mac's LAN interface. */
export const BuiltProxy = {
  start: (args) => HttpProxy.Lan.start({ ...args, interface: 'en0' }),
} satisfies Cell.Services.LifecycleEndpoint;
