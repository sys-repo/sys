import type { t } from './common.ts';

/** Create an explicit synchronous owner of cleanup callbacks. */
export const stack: t.Dispose.Lib['stack'] = () => {
  let pending: (() => void)[] | undefined = [];

  return {
    get disposed() {
      return pending === undefined;
    },
    defer(callback) {
      if (pending === undefined) throw new ReferenceError('Disposal stack is closed');
      pending.push(callback);
    },
    dispose() {
      const callbacks = pending;
      if (callbacks === undefined) return;
      pending = undefined;

      const failures: unknown[] = [];
      for (const callback of callbacks.reverse()) {
        try {
          callback();
        } catch (error) {
          failures.push(error);
        }
      }
      if (failures.length === 1) throw failures[0];
      if (failures.length > 1) throw new AggregateError(failures, 'Disposal stack cleanup failed');
    },
  };
};
