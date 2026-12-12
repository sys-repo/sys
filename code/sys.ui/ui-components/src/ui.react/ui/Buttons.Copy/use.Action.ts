import { useLayoutEffect, useRef, useState } from 'react';
import { D, type t, Time } from './common.ts';

type Lifetime = { pending?: Promise<void>; timer?: t.Cancellable };
const idle: t.CopyButton.Status = { kind: 'idle' };

/**
 * Own and publish one write outcome, independent of its triggers and presentation.
 */
export const useAction: t.CopyButton.UseAction = (write) => {
  const [status, setStatus] = useState<t.CopyButton.Status>(idle);
  const life = useRef<Lifetime>(undefined);
  const lastId = useRef(0);

  useLayoutEffect(() => {
    const current: Lifetime = {};
    life.current = current;
    return () => {
      life.current = undefined;
      current.timer?.cancel();
    };
  }, []);

  const activate = async () => {
    const current = life.current;
    if (!current) return;
    if (current.pending) return current.pending;
    if (!write) return;

    // Reserve the attempt before calling the writer, without deferring the user gesture.
    const attempt = Promise.withResolvers<void>();
    current.pending = attempt.promise;
    const id = ++lastId.current;
    try {
      current.timer?.cancel();
      setStatus(idle);
      const kind = await writeOutcome(write);
      if (life.current !== current) return;
      setStatus({ kind, id });
      current.timer = Time.delay(D.statusDelay, () => setStatus(idle));
    } finally {
      current.pending = undefined;
      attempt.resolve();
    }
  };

  return { activate, status };
};

/**
 * Helpers:
 */
async function writeOutcome(write: t.CopyButton.OnCopy) {
  try {
    await write();
    return 'copied';
  } catch {
    return 'failed';
  }
}
