import { EventEmitter } from 'node:events';
import { bindKeyboardInput } from '@sys/cli/testing';
import { expect, Time } from '../../-test.ts';
import type { t } from '../common.ts';
import { devWithDeps } from '../u.dev/mod.ts';
import { keyboardFactory } from '../u/u.keyboard.ts';
import { createDevStartupFixtures, paths, pkg } from './u.fixture.dev.ts';

type Entry = 'listen' | 'keyboard';
type ReleaseFailure = 'data' | 'error';
type Options = {
  launch?: KeyboardFixtureLaunch;
  terminal?: boolean;
  holdCleanup?: boolean;
  reporter?: 'raw' | 'screen';
  onBind?: () => void;
  redraw?: () => void;
  cleanupFailure?: Error;
  failRelease?: ReleaseFailure;
};
type Startup = ReturnType<typeof createDevStartupFixtures> & Pick<t.ViteDevDeps, 'keyboardFactory'>;
export type KeyboardFixtureLaunch = (deps: Startup) => ReturnType<typeof devWithDeps>;

/** One dev server, real keyboard dispatch, and observable input/bootstrap release gates. */
export async function keyboardFixture(options: Options = {}) {
  const input = inputFixture(options.failRelease);
  const bound = Promise.withResolvers<ReturnType<typeof bindKeyboardInput> | undefined>();
  const opened = Promise.withResolvers<string>();
  const stopping = Promise.withResolvers<void>();
  const bootstrap = Promise.withResolvers<void>();
  const release = { bootstrap: () => bootstrap.resolve(), input: input.release };
  if (!options.holdCleanup) {
    release.bootstrap();
    release.input();
  }

  const opens: string[] = [];
  const exits: number[] = [];
  let bootstrapDisposals = 0;
  const startup = createDevStartupFixtures(async () => {
    bootstrapDisposals++;
    stopping.resolve();
    await bootstrap.promise;
    if (options.cleanupFailure) throw options.cleanupFailure;
  });
  const deps = {
    ...startup,
    keyboardFactory: (args) =>
      keyboardFactory(args, {
        bind(config) {
          const binding = options.terminal === false
            ? undefined
            : bindKeyboardInput(config, input.deps);
          options.onBind?.();
          bound.resolve(binding);
          return binding;
        },
        open(url) {
          opens.push(url);
          opened.resolve(url);
        },
        exit: (code) => exits.push(code),
      }),
    createScreen: () => ({
      outputChanged() {},
      ready() {},
      dispose() {},
      redraw: options.redraw ?? (() => {}),
    }),
  } satisfies t.ViteDevDeps;
  const args = { pkg: pkg(), paths: paths(), reporter: options.reporter ?? 'screen' };
  const server = options.launch ? await options.launch(deps) : await devWithDeps(args, deps);
  const runs: Promise<void>[] = [];
  function run(method: Entry) {
    const finished = server[method]();
    runs.push(finished);
    void finished.catch(() => undefined); // A later assertion observes the original rejection.
    return finished;
  }

  return {
    server,
    opens,
    exits,
    run,
    release,
    emit: input.emit,
    assertReleased: input.assertReleased,
    get acquisitions() {
      return input.acquisitions;
    },
    get bootstrapDisposals() {
      return bootstrapDisposals;
    },
    whenOpened: () => within(opened.promise),
    whenBound: () => within(bound.promise),
    whenBootstrapStops: () => within(stopping.promise),
    whenBothStop: () => within(Promise.all([stopping.promise, input.stopping])),
    async start(method: Entry) {
      const finished = run(method);
      await within(bound.promise);
      return { finished };
    },
    async [Symbol.asyncDispose]() {
      release.bootstrap();
      release.input();
      await within(Promise.allSettled([server.dispose(), ...runs]));
    },
  };
}

function inputFixture(failRelease?: ReleaseFailure) {
  const emitter = new EventEmitter();
  const stopping = Promise.withResolvers<void>();
  const barriers: (() => void)[] = [];
  let acquisitions = 0;
  let reading = false;
  let raw = false;
  let hold = true;
  const deps: Parameters<typeof bindKeyboardInput>[1] = {
    stdin() {
      acquisitions++;
      return {
        get isRaw() {
          return raw;
        },
        setRawMode: (value) => raw = value,
        on: (event, fn) => emitter.on(event, fn),
        removeListener(event, fn) {
          if (event === failRelease) {
            failRelease = undefined;
            throw new Error('injected input release failure');
          }
          emitter.removeListener(event, fn);
        },
        pause: () => reading = false,
        resume: () => reading = true,
      };
    },
    afterPause(callback) {
      stopping.resolve();
      if (hold) barriers.push(callback);
      else queueMicrotask(callback);
    },
  };
  return {
    deps,
    get acquisitions() {
      return acquisitions;
    },
    stopping: stopping.promise,
    emit: (bytes: string) => emitter.emit('data', new TextEncoder().encode(bytes)),
    release() {
      hold = false;
      for (const callback of barriers.splice(0)) callback();
    },
    assertReleased() {
      expect(raw).to.eql(false);
      expect(reading).to.eql(false);
      expect(emitter.eventNames()).to.eql([]);
    },
  };
}

export async function expectPending(promise: Promise<void>) {
  let settled = false;
  const mark = () => settled = true;
  void promise.then(mark, mark);
  await Time.wait(0);
  expect(settled).to.eql(false);
}

export async function failureOf(promise: Promise<void>): Promise<unknown> {
  const [result] = await within(Promise.allSettled([promise]));
  if (result.status === 'fulfilled') throw new Error('Expected rejection');
  return result.reason;
}

export async function within<T>(promise: Promise<T>): Promise<T> {
  const deadline = Time.wait(1_000);
  try {
    return await Promise.race([
      promise,
      deadline.then(() => {
        throw new Error('Keyboard fixture did not settle before its deadline');
      }),
    ]);
  } finally {
    deadline.cancel();
  }
}
