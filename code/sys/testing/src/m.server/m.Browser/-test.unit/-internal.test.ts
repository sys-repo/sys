import type { Process as TProcess } from '@sys/process/t';
import { describe, expect, expectError, it, Time } from '../../-test.ts';
import type { t } from '../common.ts';
import { createCdpClient } from '../u/u.chrome.cdp.ts';
import {
  chromeArgs,
  launchModes,
  sanitizeChromeOutput,
  startChrome,
} from '../u/u.chrome.launch.ts';
import {
  guardChromeTargetOrigin,
  navigateChromeTarget,
  reloadChromeTarget,
} from '../u/u.chrome.protocol.ts';
import {
  closeChromeSession,
  combinePrimaryAndCleanup,
  connectCdpWithRetry,
} from '../u/u.chrome.session.ts';
import { normalizeOptions } from '../u/u.service-worker.input.ts';
import { pollObservation } from '../u/u.service-worker.observe.ts';
import { runScenario } from '../u/u.service-worker.ts';

type ObservationSample = {
  duration: number;
  value?: Partial<t.Browser.ServiceWorker.Observation>;
  error?: Error;
};

const sandboxBypasses = ['--no-sandbox', '--disable-setuid-sandbox', '--no-zygote'] as const;

describe('Browser Chrome lifecycle policy', () => {
  it('launch arguments → preserve browser sandbox and isolate the profile', () => {
    const mode = launchModes()[0];
    const userDataDir = '/tmp/sys-testing-profile-secret';
    const args = chromeArgs({ mode, userDataDir });

    expect(args).to.contain(mode.headlessArg);
    expect(args).to.contain(`--user-data-dir=${userDataDir}`);
    expect(args).to.contain('--remote-debugging-address=127.0.0.1');
    expect(args).to.contain('--remote-debugging-port=0');
    sandboxBypasses.forEach((flag) => expect(args.includes(flag)).to.eql(false));
  });

  it('process environment → clears ambient values before Chrome acquisition', async () => {
    let invocation: Parameters<NonNullable<t.Browser.Chrome.Start.Deps['spawn']>>[0] | undefined;
    const started = await startChrome('/fake/chrome', launchModes()[0], {
      makeProfile: () => Promise.resolve('/custom/tmp/sys-testing-chrome-environment'),
      spawn: (input) => {
        invocation = input;
        return processStub();
      },
      removeProfile: () => Promise.resolve(undefined),
      devtoolsUrl: 'ws://127.0.0.1/devtools/browser/test',
    });

    expect(started.ok).to.eql(true);
    expect(invocation?.executablePath).to.eql('/fake/chrome');
    expect(invocation?.clearEnv).to.eql(true);
    expect(invocation?.env).to.eql({ FORCE_COLOR: '0' });
    if (started.ok) await started.close();
  });

  it('startup diagnostics → redact the exact profile across custom temp shapes', () => {
    const secret = '/home/runner/work/_temp/custom profile/sys-testing-chrome-secret';
    const text = sanitizeChromeOutput(
      `failed --user-data-dir="${secret}" ${secret} file://${secret} /tmp/sys-testing-secret`,
      secret,
    );

    expect(text.includes(secret)).to.eql(false);
    expect(text.includes('/tmp/sys-testing-secret')).to.eql(false);
    expect(text).to.contain('--user-data-dir=<redacted>');
    expect(text).to.contain('<temporary-profile>');
    expect(text).to.contain('<temporary-path>');
  });

  it('invalid CDP params → rejected before frame or pending timer; next command correlates', async () => {
    const frames: string[] = [];
    const socket = Object.assign(new EventTarget(), {
      readyState: WebSocket.OPEN,
      send: (frame: string) => frames.push(frame),
      close() {},
    });
    const cdp = createCdpClient(socket as unknown as WebSocket);
    await expectError(() => cdp.send('bad', { value: undefined }));
    expect(frames).to.eql([]);
    const child = { n: 1 };
    const next = cdp.send('ok', { a: child, b: child });
    expect(frames).to.eql(['{"id":2,"method":"ok","params":{"a":{"n":1},"b":{"n":1}}}']);
    socket.dispatchEvent(new MessageEvent('message', { data: '{"id":2,"result":{"ok":true}}' }));
    expect(await next).to.eql({ ok: true });
    cdp.close();
  });

  it('CDP retry → respects one bounded connection deadline', async () => {
    const started = Time.now.timestamp;
    let attempts = 0;
    let caught: unknown;
    try {
      await connectCdpWithRetry(
        'ws://127.0.0.1:1/devtools/browser/test',
        async (_url, timeout) => {
          attempts += 1;
          await Time.wait((timeout ?? 1) + 10);
          throw new Error('silent endpoint');
        },
        40,
      );
    } catch (cause) {
      caught = cause;
    }

    expect(caught).to.be.instanceOf(Error);
    expect(attempts).to.eql(1);
    expect(Time.now.timestamp - started < 250).to.eql(true);
  });

  it('navigation correlation → ignores stale main-frame events from an earlier loader', async () => {
    let emit: ((message: t.Browser.Chrome.Cdp.Message) => void) | undefined;
    let navigateReturned = false;
    const cdp = protocolStub({
      on(handler) {
        emit = handler;
        return () => undefined;
      },
      async send<T = Record<string, unknown>>(method: string) {
        if (method !== 'Page.navigate') return {} as T;
        emit?.({
          method: 'Page.lifecycleEvent',
          sessionId: 'session',
          params: { frameId: 'main', loaderId: 'stale-loader', name: 'load' },
        });
        navigateReturned = true;
        setTimeout(() => {
          emit?.({
            method: 'Page.lifecycleEvent',
            sessionId: 'session',
            params: { frameId: 'main', loaderId: 'current-loader', name: 'load' },
          });
        }, 20);
        return { loaderId: 'current-loader' } as T;
      },
    });

    await navigateChromeTarget(cdp, 'session', 'main', 'http://127.0.0.1/', 500);
    expect(navigateReturned).to.eql(true);
  });

  it('reload correlation → requires a new main-frame load lifecycle', async () => {
    let predicate: ((message: t.Browser.Chrome.Cdp.Message) => boolean) | undefined;
    const waiter = Promise.resolve({
      method: 'Page.lifecycleEvent',
      sessionId: 'session',
      params: { frameId: 'main', loaderId: 'current-loader', name: 'load' },
    }) as t.Browser.Chrome.Cdp.Waiter;
    Object.defineProperty(waiter, 'cancel', { value: () => undefined });
    let frameReads = 0;
    const cdp = protocolStub({
      async send<T = Record<string, unknown>>(method: string) {
        if (method === 'Page.getFrameTree') {
          frameReads += 1;
          const loaderId = frameReads === 1 ? 'previous-loader' : 'current-loader';
          return { frameTree: { frame: { id: 'main', loaderId } } } as T;
        }
        return {} as T;
      },
      waitFor(_method, _sessionId, _timeout, filter) {
        predicate = filter;
        predicate?.({
          method: 'Page.lifecycleEvent',
          sessionId: 'session',
          params: { frameId: 'main', loaderId: 'current-loader', name: 'load' },
        });
        return waiter;
      },
    });

    await reloadChromeTarget(cdp, 'session', 'main', 100);
    expect(
      predicate?.({
        method: 'Page.lifecycleEvent',
        sessionId: 'session',
        params: { frameId: 'main', loaderId: 'previous-loader', name: 'load' },
      }),
    ).to.eql(false);
    expect(
      predicate?.({
        method: 'Page.lifecycleEvent',
        sessionId: 'session',
        params: { frameId: 'main', loaderId: 'current-loader', name: 'load' },
      }),
    ).to.eql(true);
  });

  it('reload command failure → cancels its abandoned event waiter', async () => {
    let cancelCalls = 0;
    const waiting = new Promise<t.Browser.Chrome.Cdp.Message>(() =>
      undefined
    ) as t.Browser.Chrome.Cdp.Waiter;
    Object.defineProperty(waiting, 'cancel', { value: () => cancelCalls += 1 });
    const cdp = protocolStub({
      async send<T = Record<string, unknown>>(method: string) {
        if (method === 'Page.getFrameTree') {
          return { frameTree: { frame: { id: 'main', loaderId: 'previous-loader' } } } as T;
        }
        throw new Error('reload-command-failed');
      },
      waitFor() {
        return waiting;
      },
    });

    let caught: unknown;
    try {
      await reloadChromeTarget(cdp, 'session', 'main', 100);
    } catch (cause) {
      caught = cause;
    }

    expect(caught).to.be.instanceOf(Error);
    expect((caught as Error).message).to.contain('reload-command-failed');
    expect(cancelCalls).to.eql(1);
  });

  it('origin guard → retains a violation queued after an earlier settle', async () => {
    let emit: ((message: t.Browser.Chrome.Cdp.Message) => void) | undefined;
    const cdp = protocolStub({
      on(handler) {
        emit = handler;
        return () => undefined;
      },
      async send<T = Record<string, unknown>>(method: string) {
        if (method === 'Fetch.continueRequest') await Time.wait(20);
        return {} as T;
      },
    });
    const guard = await guardChromeTargetOrigin(
      cdp,
      'session',
      'main',
      'http://127.0.0.1:1234',
    );

    emit?.({
      method: 'Fetch.requestPaused',
      sessionId: 'session',
      params: {
        requestId: 'allowed',
        request: { url: 'http://127.0.0.1:1234/' },
        resourceType: 'Document',
        frameId: 'main',
      },
    });
    setTimeout(() => {
      emit?.({
        method: 'Fetch.requestPaused',
        sessionId: 'session',
        params: {
          requestId: 'blocked',
          request: { url: 'https://example.com/' },
          resourceType: 'Document',
          frameId: 'main',
        },
      });
    }, 5);

    let caught: unknown;
    try {
      await guard.settle();
    } catch (cause) {
      caught = cause;
    }
    expect(caught).to.be.instanceOf(Error);
    expect((caught as Error).message).to.contain('fixed-origin escape');
  });

  it('origin guard setup failure → unregisters its event listener', async () => {
    let offCalls = 0;
    const setup = new Error('fetch-enable-failed');
    const cdp = protocolStub({
      on() {
        return () => offCalls += 1;
      },
      async send<T = Record<string, unknown>>(method: string) {
        if (method === 'Fetch.enable') throw setup;
        return {} as T;
      },
    });

    let caught: unknown;
    try {
      await guardChromeTargetOrigin(cdp, 'session', 'main', 'http://127.0.0.1:1234');
    } catch (cause) {
      caught = cause;
    }
    expect(caught).to.equal(setup);
    expect(offCalls).to.eql(1);
  });

  it('origin guard close → disables Fetch after draining queued work', async () => {
    const order: string[] = [];
    let emit: ((message: t.Browser.Chrome.Cdp.Message) => void) | undefined;
    const cdp = protocolStub({
      on(handler) {
        emit = handler;
        return () => undefined;
      },
      async send<T = Record<string, unknown>>(method: string) {
        if (method === 'Fetch.continueRequest') {
          await Time.wait(10);
          order.push('continue');
        }
        if (method === 'Fetch.disable') order.push('disable');
        return {} as T;
      },
    });
    const guard = await guardChromeTargetOrigin(
      cdp,
      'session',
      'main',
      'http://127.0.0.1:1234',
    );
    emit?.({
      method: 'Fetch.requestPaused',
      sessionId: 'session',
      params: {
        requestId: 'allowed',
        request: { url: 'http://127.0.0.1:1234/' },
        resourceType: 'Document',
        frameId: 'main',
      },
    });

    await guard.close(100);
    await guard.close(100);
    expect(order).to.eql(['continue', 'disable']);
  });

  it('origin guard close → retains a violation queued during disable', async () => {
    let emit: ((message: t.Browser.Chrome.Cdp.Message) => void) | undefined;
    const cdp = protocolStub({
      on(handler) {
        emit = handler;
        return () => undefined;
      },
      async send<T = Record<string, unknown>>(method: string) {
        if (method === 'Fetch.disable') {
          emit?.({
            method: 'Fetch.requestPaused',
            sessionId: 'session',
            params: {
              requestId: 'blocked-during-disable',
              request: { url: 'https://example.com/' },
              resourceType: 'Document',
              frameId: 'main',
            },
          });
        }
        return {} as T;
      },
    });
    const guard = await guardChromeTargetOrigin(
      cdp,
      'session',
      'main',
      'http://127.0.0.1:1234',
    );

    let caught: unknown;
    try {
      await guard.close(100);
    } catch (cause) {
      caught = cause;
    }
    expect(caught).to.be.instanceOf(Error);
    expect((caught as Error).message).to.contain('fixed-origin escape');
  });

  it('origin guard close → retains violation and Fetch-disable failure identities', async () => {
    const cleanup = new Error('fetch-disable-failed');
    let emit: ((message: t.Browser.Chrome.Cdp.Message) => void) | undefined;
    const cdp = protocolStub({
      on(handler) {
        emit = handler;
        return () => undefined;
      },
      async send<T = Record<string, unknown>>(method: string) {
        if (method === 'Fetch.disable') throw cleanup;
        return {} as T;
      },
    });
    const guard = await guardChromeTargetOrigin(
      cdp,
      'session',
      'main',
      'http://127.0.0.1:1234',
    );
    emit?.({
      method: 'Fetch.requestPaused',
      sessionId: 'session',
      params: {
        requestId: 'blocked',
        request: { url: 'https://example.com/' },
        resourceType: 'Document',
        frameId: 'main',
      },
    });

    let caught: unknown;
    try {
      await guard.close(100);
    } catch (cause) {
      caught = cause;
    }
    expect(caught).to.be.instanceOf(SuppressedError);
    expect((caught as SuppressedError).error).to.be.instanceOf(Error);
    expect(((caught as SuppressedError).error as Error).message).to.contain(
      'fixed-origin escape',
    );
    expect((caught as SuppressedError).suppressed).to.equal(cleanup);
  });

  it('primary and cleanup failures → retain operation as primary identity', () => {
    const primary = new Error('operation-failed');
    const combined = combinePrimaryAndCleanup(primary, [
      { stage: 'process-close', error: 'process-live', unresolved: true },
      { stage: 'profile-remove', error: 'profile-live', unresolved: true },
    ]);

    expect(combined).to.be.instanceOf(SuppressedError);
    expect(combined.error).to.equal(primary);
    expect(combined.suppressed).to.be.instanceOf(Error);
    expect((combined.suppressed as Error).message).to.contain('process-live');
    expect((combined.suppressed as Error).message).to.contain('profile-live');
  });

  it('error-like primary → preserves typed enumerable evidence through cleanup failure', () => {
    const combined = combinePrimaryAndCleanup(
      { name: 'TypedOperationError', message: 'operation-failed', code: 'E_OPERATION' },
      [{ stage: 'process-close', error: 'process-live', unresolved: true }],
    );
    const primary = combined.error as Error & { code?: string };

    expect(primary).to.be.instanceOf(Error);
    expect(primary.name).to.eql('TypedOperationError');
    expect(primary.message).to.eql('operation-failed');
    expect(primary.code).to.eql('E_OPERATION');
  });

  it('listener setup failure → closes the spawned process before removing its profile', async () => {
    const order: string[] = [];
    const result = await startChrome('/fake/chrome', launchModes()[0], {
      makeProfile: async () => '/custom/tmp/sys-testing-chrome-listener-fault',
      spawn: () =>
        processStub({
          dispose: async () => {
            order.push('process-close');
          },
          onStdErr: () => {
            throw new Error('listener-setup-failed');
          },
        }),
      removeProfile: async () => {
        order.push('profile-remove');
      },
    });

    expect(result.ok).to.eql(false);
    if (result.ok) throw new Error('expected failed start');
    expect(result.error).to.contain('listener-setup-failed');
    expect(result.cleanup).to.eql([]);
    expect(order).to.eql(['process-close', 'profile-remove']);
  });

  it('synchronous process-close failure → retains profile and reports unresolved ownership', async () => {
    const profile = '/custom/tmp/sys-testing-chrome-sync-fault';
    let removeCalls = 0;
    const result = await startChrome('/fake/chrome', launchModes()[0], {
      makeProfile: async () => profile,
      spawn: () =>
        processStub({
          dispose: () => {
            throw new Error('process-close-threw');
          },
        }),
      removeProfile: async () => {
        removeCalls += 1;
      },
      startTimeout: 1,
      closeTimeout: 10,
    });

    expect(result.ok).to.eql(false);
    if (result.ok) throw new Error('expected failed start');
    expect(result.cleanup).to.eql([
      { stage: 'process-close', error: 'process-close-threw', unresolved: true },
    ]);
    expect(removeCalls).to.eql(0);
    expect(result.error.includes(profile)).to.eql(false);
  });

  it('process-close failure → retains profile and reports unresolved ownership', async () => {
    const profile = '/custom/tmp/sys-testing-chrome-fault';
    let removeCalls = 0;
    const proc = processStub({
      dispose: async () => {
        throw new Error('process-still-running');
      },
    });
    const result = await startChrome('/fake/chrome', launchModes()[0], {
      makeProfile: async () => profile,
      spawn: () => proc,
      removeProfile: async () => {
        removeCalls += 1;
      },
      startTimeout: 1,
      closeTimeout: 10,
    });

    expect(result.ok).to.eql(false);
    if (result.ok) throw new Error('expected failed start');
    expect(result.cleanup).to.eql([
      { stage: 'process-close', error: 'process-still-running', unresolved: true },
    ]);
    expect(removeCalls).to.eql(0);
    expect(result.error.includes(profile)).to.eql(false);
  });

  it('profile removal → occurs only after process-close settlement', async () => {
    const order: string[] = [];
    const started = await startChrome('/fake/chrome', launchModes()[0], {
      makeProfile: async () => '/custom/tmp/sys-testing-chrome-order',
      spawn: () =>
        processStub({
          dispose: async () => {
            order.push('process-close');
          },
        }),
      removeProfile: async () => {
        order.push('profile-remove');
      },
      devtoolsUrl: 'ws://127.0.0.1/devtools/browser/test',
    });

    expect(started.ok).to.eql(true);
    if (!started.ok) throw new Error('expected successful start');
    await started.close();
    expect(order).to.eql(['process-close', 'profile-remove']);
    await started.close();
    expect(order).to.eql(['process-close', 'profile-remove']);
  });

  it('profile-remove timeout → reports unresolved ownership without leaking path', async () => {
    const profile = '/custom/tmp/sys-testing-chrome-remove-timeout';
    const result = await startChrome('/fake/chrome', launchModes()[0], {
      makeProfile: async () => profile,
      spawn: () => processStub(),
      removeProfile: () => new Promise(() => undefined),
      startTimeout: 1,
      profileRemoveTimeout: 5,
    });

    expect(result.ok).to.eql(false);
    if (result.ok) throw new Error('expected failed start');
    expect(result.cleanup.length).to.eql(1);
    expect(result.cleanup[0]).to.include({ stage: 'profile-remove', unresolved: true });
    expect(result.cleanup[0].error).to.contain('Timed out after 5ms');
    expect(result.cleanup[0].error.includes(profile)).to.eql(false);
  });

  it('session cleanup → reports all failures and calls process/profile owner once', async () => {
    const sent: string[] = [];
    let closed = 0;
    let processClose = 0;
    const cdp = cdpStub({
      async send(method) {
        sent.push(method);
        throw new Error('browser-ack-failed');
      },
      close() {
        closed += 1;
      },
    });
    const start: t.Browser.Chrome.Start.Started = {
      ok: true,
      browserWs: 'ws://127.0.0.1/devtools/browser/test',
      profilePath: '/custom/tmp/sys-testing-chrome-session-cleanup',
      stderr: () => '',
      async close() {
        processClose += 1;
        return Object.freeze([
          { stage: 'process-close' as const, error: 'process-live', unresolved: true },
          { stage: 'profile-remove' as const, error: 'profile-live', unresolved: true },
        ]);
      },
    };

    let caught: unknown;
    try {
      await closeChromeSession(cdp, start);
    } catch (cause) {
      caught = cause;
    }
    expect(caught).to.be.instanceOf(Error);
    expect((caught as Error).message).to.contain('browser-ack-failed');
    expect((caught as Error).message).to.contain('process-live');
    expect((caught as Error).message).to.contain('profile-live');
    expect(sent).to.eql(['Browser.close']);
    expect(closed).to.eql(1);
    expect(processClose).to.eql(1);
  });
});

describe('Browser Service Worker observation deadlines', () => {
  it('slow first snapshot → returns unmatched evidence without shrinking the command budget', async () => {
    const fixture = observationFixture([{ duration: 60 }]);
    const result = await fixture.poll();

    expect(result).to.include({ matched: false, attempts: 1 });
    expect(result.observation.registrations).to.eql([]);
    expect(fixture.calls).to.eql([{ started: 0, timeout: 1_000 }]);
    expect(fixture.waits).to.eql([]);
  });

  it('final snapshot → keeps its command budget when only 1ms remains for polling', async () => {
    const fixture = observationFixture([
      { duration: 39 },
      { duration: 20, value: { cacheNames: ['last-snapshot'] } },
    ]);
    const result = await fixture.poll();

    expect(result).to.include({ matched: false, attempts: 2 });
    expect(result.observation.cacheNames).to.eql(['last-snapshot']);
    expect(fixture.calls).to.eql([
      { started: 0, timeout: 1_000 },
      { started: 49, timeout: 1_000 },
    ]);
    expect(fixture.waits).to.eql([10]);
  });

  it('polling deadline reached during wait → retains the last snapshot without another command', async () => {
    const fixture = observationFixture([{ duration: 45 }]);
    const result = await fixture.poll();

    expect(result).to.include({ matched: false, attempts: 1 });
    expect(fixture.calls).to.eql([{ started: 0, timeout: 1_000 }]);
    expect(fixture.waits).to.eql([5]);
  });

  it('in-flight snapshot matches after polling deadline → accepts the completed evidence', async () => {
    const fixture = observationFixture([{ duration: 60 }]);
    const result = await fixture.poll({ kind: 'registrations', count: 0 });

    expect(result).to.include({ matched: true, attempts: 1 });
    expect(fixture.calls).to.eql([{ started: 0, timeout: 1_000 }]);
    expect(fixture.waits).to.eql([]);
  });

  it('CDP failure after a successful snapshot → rejects rather than returning stale evidence', async () => {
    const error = new Error('Chrome DevTools Protocol connection closed.');
    const fixture = observationFixture([{ duration: 39 }, { duration: 0, error }]);
    let caught: unknown;
    try {
      await fixture.poll();
    } catch (cause) {
      caught = cause;
    }

    expect(caught).to.equal(error);
    expect(fixture.calls.length).to.eql(2);
  });

  it('snapshot exceeds command budget → still rejects with the transport timeout', async () => {
    const fixture = observationFixture([{ duration: 1_001 }]);
    let caught: unknown;
    try {
      await fixture.poll();
    } catch (cause) {
      caught = cause;
    }

    expect(caught).to.be.instanceOf(Error);
    expect((caught as Error).message).to.eql('Timed out waiting for CDP command: Runtime.evaluate');
    expect(fixture.calls).to.eql([{ started: 0, timeout: 1_000 }]);
  });
});

describe('Browser Service Worker scenario admission', () => {
  it('array subclass → runs the normalized actions without calling the caller iterator', async () => {
    let entriesCalls = 0;
    const shared = { description: 'caller-owned detail' };
    class Steps extends Array<t.Browser.ServiceWorker.Step> {
      override entries() {
        entriesCalls += 1;
        return [{ ...this[0], left: shared, right: shared }].entries();
      }
    }
    const action = { kind: 'navigate' as const, url: scenarioUrl };
    const fixture = resultScenarioFixture({ cacheNames: [], steps: new Steps(action) });
    const result = await fixture.run();
    expect(result.steps.map((step) => step.action)).to.eql([action]);
    expect(entriesCalls).to.eql(0);
  });

  it('steps getter and array length → read each once before indexed normalization', () => {
    let stepsReads = 0;
    let lengthReads = 0;
    const action = { kind: 'navigate' as const, url: scenarioUrl };
    const source = new Proxy([action], {
      get(target, key, receiver) {
        if (key === 'length') lengthReads += 1;
        return Reflect.get(target, key, receiver);
      },
    });
    const input = normalizeOptions({
      get steps() {
        stepsReads += 1;
        return source;
      },
    });
    expect(input.steps).to.eql([action]);
    expect(stepsReads).to.eql(1);
    expect(lengthReads).to.eql(1);
  });

  it('changing action and expectation getters → retains only the admitted values', () => {
    let urlReads = 0;
    let countReads = 0;
    let timeoutReads = 0;
    const input = normalizeOptions({
      steps: [
        {
          kind: 'navigate',
          get url() {
            urlReads += 1;
            return urlReads === 1 ? scenarioUrl : 'not a URL';
          },
        },
        {
          kind: 'observe',
          get timeout() {
            timeoutReads += 1;
            return timeoutReads === 1 ? 100 : -1;
          },
          expect: {
            kind: 'registrations',
            get count() {
              countReads += 1;
              return countReads === 1 ? 0 : -1;
            },
          },
        },
      ],
    });
    expect(input.steps).to.eql([
      { kind: 'navigate', url: scenarioUrl },
      { kind: 'observe', expect: { kind: 'registrations', count: 0 }, timeout: 100 },
    ]);
  });
});

describe('Browser Service Worker result bytes', () => {
  it('512,000 UTF-8 bytes → returns complete step and aggregate diagnostics', async () => {
    const fixture = resultLimitFixture();
    expect(new TextEncoder().encode(fixture.expected).byteLength).to.eql(512_000);
    const result = await fixture.run();
    expect(await Response.json(result).text()).to.eql(fixture.expected);
  });

  it('512,001 UTF-8 bytes → rejects the complete result after the steps settle', async () => {
    const fixture = resultLimitFixture(1);
    expect(new TextEncoder().encode(fixture.expected).byteLength).to.eql(512_001);
    const error = await expectError(fixture.run);
    expect(error.message).to.eql('Browser Service Worker result exceeded 512000 bytes.');
    expect(fixture.commands.at(-1)).to.eql('Fetch.disable');
  });

  it('oversized first step → stops before the next action', async () => {
    const cacheNames = Array.from({ length: 126 }, (_, index) => String(index).padEnd(4_096, 'x'));
    const fixture = resultScenarioFixture({ cacheNames });
    const error = await expectError(fixture.run);
    expect(error.message).to.eql('Browser Service Worker result exceeded 512000 bytes.');
    expect(fixture.commands.filter((method) => method === 'Page.navigate')).to.eql([
      'Page.navigate',
    ]);
    expect(Object.hasOwn(error, 'diagnostics')).to.eql(false);
  });

  it('oversized observe step → rejects as an action error before the next action', async () => {
    const cacheNames = Array.from({ length: 126 }, (_, index) => String(index).padEnd(4_096, 'x'));
    const fixture = resultScenarioFixture({
      cacheNames,
      cacheNamesAtSnapshot: 1,
      steps: [
        { kind: 'navigate', url: scenarioUrl },
        { kind: 'observe', expect: { kind: 'registrations', count: 0 } },
        { kind: 'navigate', url: scenarioUrl },
      ],
    });
    const error = await expectError(fixture.run);
    const message = 'Browser Service Worker result exceeded 512000 bytes.';
    expect(error.message).to.eql(message);
    expect(Object.getOwnPropertyDescriptor(error, 'diagnostics')?.value).to.eql({
      entries: [{ source: 'navigation', level: 'error', text: message, truncated: false }],
      truncated: false,
      omitted: 0,
      omittedErrors: 0,
    });
    expect(fixture.commands.filter((method) => method === 'Page.navigate')).to.eql([
      'Page.navigate',
    ]);
  });
});

const scenarioOrigin = 'http://127.0.0.1';
const scenarioUrl = `${scenarioOrigin}/`;

function resultLimitFixture(extraBytes = 0) {
  const warning = 'é"\\\n'.repeat(250);
  const finalWarning = 'after both steps';
  const count = [60, 63];
  const warnings = count.map((length) => Array.from({ length }, () => warning));

  // Independent byte oracle: literal compact JSON with its own escaping and every occurrence.
  const entry = (text: string) =>
    `{"source":"console","level":"warning","text":"${text}","truncated":false}`;
  const escaped = entry(String.raw`é\"\\\n`.repeat(250));
  const stepEntries = count.map((length) => Array.from({ length }, () => escaped));
  const diagnostics = (entries: string[]) =>
    `{"entries":[${entries.join(',')}],"truncated":false,"omitted":0,"omittedErrors":0}`;
  const expectedJson = (cacheName: string) => {
    const steps = stepEntries.map((entries, index) => {
      const cacheEntry = index === 0 ? `"${cacheName}"` : '';
      return [
        `{"index":${index},"action":{"kind":"navigate","url":"${scenarioUrl}"},`,
        `"outcome":{"kind":"completed"},"observation":{"href":"${scenarioUrl}","origin":"${scenarioOrigin}",`,
        '"available":{"serviceWorker":true,"cacheStorage":true},"registrations":[],',
        `"cacheNames":[${cacheEntry}],`,
        '"truncated":{"registrations":false,"cacheNames":false,"strings":false}},',
        `"diagnostics":${diagnostics(entries)}}`,
      ].join('');
    });
    return [
      `{"ok":true,"browser":"Chrome","origin":"${scenarioOrigin}","steps":[${steps.join(',')}],`,
      `"diagnostics":${diagnostics([...stepEntries.flat(), entry(finalWarning)])},`,
      '"attestation":"controlled-run-only"}',
    ].join('');
  };
  const baseBytes = new TextEncoder().encode(expectedJson('')).byteLength;
  const cacheName = 'x'.repeat(512_000 - baseBytes + extraBytes);
  const fixture = resultScenarioFixture({ cacheNames: [cacheName], warnings, finalWarning });
  return { ...fixture, expected: expectedJson(cacheName) };
}

function resultScenarioFixture(args: {
  cacheNames: string[];
  cacheNamesAtSnapshot?: number;
  steps?: readonly t.Browser.ServiceWorker.Step[];
  warnings?: string[][];
  finalWarning?: string;
}) {
  type Message = t.Browser.Chrome.Cdp.Message;
  const commands: string[] = [];
  const listeners = new Set<(message: Message) => void>();
  const emit = (message: Message) => listeners.forEach((handler) => handler(message));
  const warn = (value: string) =>
    emit({
      sessionId: 'session',
      method: 'Runtime.consoleAPICalled',
      params: { type: 'warning', args: [{ value }] },
    });
  let index = -1;
  let snapshots = 0;
  const cdp = protocolStub({
    on(handler) {
      listeners.add(handler);
      return () => listeners.delete(handler);
    },
    send<T = Record<string, unknown>>(method: string) {
      return Promise.resolve(reply(method) as T);
    },
  });

  function reply(method: string) {
    commands.push(method);
    if (method === 'Target.createTarget') return { targetId: 'target' };
    if (method === 'Target.attachToTarget') return { sessionId: 'session' };
    if (method === 'Page.getFrameTree') return { frameTree: { frame: { id: 'main' } } };
    if (method === 'Page.navigate') {
      index += 1;
      const loaderId = `loader-${index}`;
      args.warnings?.[index].forEach(warn);
      emit({
        sessionId: 'session',
        method: 'Page.lifecycleEvent',
        params: { frameId: 'main', name: 'load', loaderId },
      });
      return { loaderId };
    }
    if (method === 'Runtime.evaluate') {
      const snapshotIndex = snapshots;
      snapshots += 1;
      const value: t.Browser.ServiceWorker.Observation = {
        href: scenarioUrl,
        origin: scenarioOrigin,
        available: { serviceWorker: true, cacheStorage: true },
        registrations: [],
        cacheNames: snapshotIndex === (args.cacheNamesAtSnapshot ?? 0) ? args.cacheNames : [],
        truncated: { registrations: false, cacheNames: false, strings: false },
      };
      return { result: { value } };
    }
    if (method === 'Fetch.disable' && args.finalWarning) warn(args.finalWarning);
    return {};
  }

  const input = normalizeOptions({
    steps: args.steps ?? [0, 1].map(() => ({ kind: 'navigate' as const, url: scenarioUrl })),
    timeout: 5_000,
    settle: 0,
    maxDiagnostics: 200,
    maxDiagnosticLength: 2_000,
  });
  return { commands, run: () => runScenario(cdp, input) };
}

function observationFixture(samples: readonly ObservationSample[]) {
  const origin = 'http://127.0.0.1';
  const calls: { started: number; timeout: number | undefined }[] = [];
  const waits: number[] = [];
  let now = 0;
  const cdp = protocolStub({
    send<T = Record<string, unknown>>(
      method: string,
      _params?: Record<string, unknown>,
      _sessionId?: string,
      timeout?: number,
    ) {
      expect(method).to.eql('Runtime.evaluate');
      const sample = samples[calls.length];
      if (!sample) throw new Error('Unexpected additional observation command.');
      calls.push({ started: now, timeout });
      now += sample.duration;
      if (sample.duration > (timeout ?? 0)) {
        return Promise.reject(new Error('Timed out waiting for CDP command: Runtime.evaluate'));
      }
      if (sample.error) return Promise.reject(sample.error);
      const value: t.Browser.ServiceWorker.Observation = {
        href: `${origin}/`,
        origin,
        available: { serviceWorker: true, cacheStorage: true },
        registrations: [],
        cacheNames: [],
        truncated: { registrations: false, cacheNames: false, strings: false },
        ...sample.value,
      };
      return Promise.resolve({ result: { value } } as T);
    },
  });
  const clock = {
    now: () => now,
    wait(msecs: number) {
      waits.push(msecs);
      now += msecs;
      return Promise.resolve();
    },
  };
  return {
    calls,
    waits,
    poll(expectation: t.Browser.ServiceWorker.Expectation = { kind: 'registrations', count: 1 }) {
      return pollObservation(
        cdp,
        'session',
        origin,
        { kind: 'observe', expect: expectation },
        { timeout: 1_000, pollInterval: 10 },
        50,
        clock,
      );
    },
  };
}

function processStub(
  overrides: Partial<Pick<TProcess.Handle, 'dispose' | 'onStdErr' | 'onStdOut'>> = {},
): Pick<TProcess.Handle, 'dispose' | 'onStdErr' | 'onStdOut'> {
  let api!: Pick<TProcess.Handle, 'dispose' | 'onStdErr' | 'onStdOut'>;
  api = {
    dispose: async () => undefined,
    onStdOut: () => api as TProcess.Handle,
    onStdErr: () => api as TProcess.Handle,
    ...overrides,
  };
  return api;
}

function protocolStub(
  overrides: Partial<t.Browser.Chrome.Cdp.ProtocolClient> = {},
): t.Browser.Chrome.Cdp.ProtocolClient {
  return {
    async send<T = Record<string, unknown>>() {
      return {} as T;
    },
    on() {
      return () => undefined;
    },
    waitFor() {
      const waiter = Promise.resolve({}) as t.Browser.Chrome.Cdp.Waiter;
      Object.defineProperty(waiter, 'cancel', { value: () => undefined });
      return waiter;
    },
    ...overrides,
  };
}

function cdpStub(
  overrides: Partial<t.Browser.Chrome.Cdp.Client> = {},
): t.Browser.Chrome.Cdp.Client {
  return {
    async send<T = Record<string, unknown>>() {
      return {} as T;
    },
    on() {
      return () => undefined;
    },
    waitFor() {
      const waiter = Promise.resolve({}) as t.Browser.Chrome.Cdp.Waiter;
      Object.defineProperty(waiter, 'cancel', { value: () => undefined });
      return waiter;
    },
    close() {
      // No-op stub.
    },
    ...overrides,
  };
}
