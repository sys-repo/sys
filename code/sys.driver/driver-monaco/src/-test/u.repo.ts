import { type t, Time } from './common.ts';

/** Dispose a test repo and drain Automerge's non-cancellable 100 ms throttle timers. */
export async function disposeTestRepo(repo: t.CrdtRepo) {
  await repo.dispose();
  await Time.wait(110);
}
