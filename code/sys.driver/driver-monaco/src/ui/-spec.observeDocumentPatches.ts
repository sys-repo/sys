import { Signal, Str, type t } from './common.ts';

/** Log patches from the selected document until selection changes or the effect is disposed. */
export function observeDocumentPatches(selected: t.Signal<t.CrdtRef | undefined>) {
  return Signal.effect((run) => {
    selected.value?.events(run.life).$.subscribe((event) => {
      const count = event.patches.length;
      const patches = `${count}-${Str.plural(count, 'patch', 'patches')}`;
      console.info(`⚡️ Signal.effect(life):doc(${patches}):`, event);
    });
  });
}
