import { Rx, type t } from './common.ts';

/** Subject and debug renderers for a context must address the same editor, including on re-init. */
export function editorHosts<T extends object>(create: (bus$: t.EditorBus.Subject) => T) {
  const hosts = new WeakMap<t.DevCtx, T>();
  return (ctx: t.DevCtx) => {
    const existing = hosts.get(ctx);
    if (existing !== undefined) return existing;

    // Folding and ready events have no editor id: route them on the originating host's bus.
    const host = create(Rx.subject<t.EditorEvent.Shape>());
    hosts.set(ctx, host);
    return host;
  };
}
