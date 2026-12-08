import type { t } from './common.ts';

/**
 * Create an empty synchronous cleanup stack.
 */
export const stack: t.Dispose.Lib['stack'] = () => createStack();

/**
 * Run setup with rollback on failure.
 */
export const stackWith: t.Dispose.Lib['stackWith'] = (setup) => createStack(setup);

function createStack(setup?: Parameters<t.Dispose.Lib['stackWith']>[0]): t.Dispose.Stack {
  let pending: (() => void)[] | undefined = [];
  const owner: t.Dispose.Stack = {
    dispose: () => drain([]),
    get disposed() {
      return pending === undefined;
    },
    defer(callback) {
      if (pending === undefined) throw new ReferenceError('Disposal stack is closed');
      pending.push(callback);
    },
  };

  try {
    setup?.(owner.defer);
  } catch (error) {
    drain([error]); // Put the setup failure first, even when rollback also fails.
  }
  return owner;

  function drain(failures: unknown[]) {
    const callbacks = pending;
    if (callbacks === undefined) return;
    pending = undefined;
    for (const callback of callbacks.reverse()) {
      try {
        callback();
      } catch (error) {
        failures.push(error);
      }
    }
    if (failures.length === 1) throw failures[0];
    if (failures.length > 1) throw new AggregateError(failures, 'Disposal stack cleanup failed');
  }
}
