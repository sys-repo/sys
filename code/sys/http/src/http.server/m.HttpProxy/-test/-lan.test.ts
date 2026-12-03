import { Cli, describe, expect, expectError, it, Rx, type t, Time } from '../../../-test.ts';
import { withTimeout } from '../../m.HttpServer/-test/u.fixture.usingServer.ts';
import { startLanWith } from '../m/m.HttpProxyLan.ts';
import { HttpProxy } from '../mod.ts';
import { selectLanAddress } from '../m/u.lan.address.ts';
import { captureInfo } from './u.fixture.console.ts';
import {
  availablePort,
  type Dependencies,
  INTERFACE,
  interfaceAddress,
  LAN,
  lanConfig,
  PRIMARY,
  TEST_LAN,
  testBind,
} from './u.fixture.lan.ts';

const NETWORK: Dependencies = { interfaces: () => [interfaceAddress()], bind: testBind };
const NO_LAN: Dependencies = {
  interfaces() {
    throw new Error('must not inspect interfaces');
  },
  bind() {
    throw new Error('must not bind a pair');
  },
};

function assertReusable(port: number) {
  using primary = Deno.listen({ hostname: PRIMARY, port });
  using lan = Deno.listen({ hostname: TEST_LAN, port });
  expect(primary.addr.port).to.eql(lan.addr.port);
}

describe('HttpProxy.Lan interface selection', () => {
  it('requires an explicit interface rather than falling back to ordinary startup', async () => {
    const message = 'expected a non-empty interface name';
    // @ts-expect-error The runtime also rejects an untyped call without an interface.
    await expectError(() => HttpProxy.Lan.start({}), message);
    for (const name of ['', ' ', ' en0']) {
      await expectError(() => startLanWith(NO_LAN, { interface: name }), message);
    }
  });

  it('selects the named interface, not the first private address in the list', () => {
    const selected = '172.16.0.12';
    const rows = [
      interfaceAddress(LAN, 'other'),
      interfaceAddress(selected),
      interfaceAddress(selected),
    ];
    expect(selectLanAddress(INTERFACE, rows)).to.eql(selected);
  });

  it('requires loopback, strict nonzero port and a root before discovery', async () => {
    const cases = [
      [{ hostname: '0.0.0.0' }, 'numeric loopback primary'],
      [{ hostname: 'localhost' }, 'numeric loopback primary'],
      [{ strictPort: false }, 'strict, nonzero listener port'],
      [{ port: 0 }, 'strict, nonzero listener port'],
      [{ root: undefined }, 'requires a proxy root'],
    ] as const;
    for (const [overrides, message] of cases) {
      const input = { ...inlineConfig(1234), ...overrides };
      await expectError(() => startLanWith(NO_LAN, input), message);
    }
  });

  it('fails closed for zero or multiple eligible addresses on the selected interface', () => {
    const ineligible = [
      interfaceAddress(LAN, 'other'),
      interfaceAddress('127.0.0.1'),
      interfaceAddress('169.254.0.1'),
      interfaceAddress('172.32.1.2'),
      interfaceAddress('::1', INTERFACE, 'IPv6'),
    ];
    expect(() => selectLanAddress(INTERFACE, ineligible))
      .to.throw(`interface '${INTERFACE}' has no assigned RFC 1918 IPv4`);
    const many = [...ineligible, interfaceAddress(), interfaceAddress('10.0.0.6')];
    expect(() => selectLanAddress(INTERFACE, many))
      .to.throw(`interface '${INTERFACE}' has multiple assigned RFC 1918 IPv4`);
  });
});

describe('HttpProxy.Lan lifecycle', () => {
  it('external quit → finished fulfills and both addresses can be rebound without close', async () => {
    const port = availablePort();
    const input = inlineConfig(port);
    const quit = Rx.subject<t.DisposeEvent>();
    const binds: unknown[] = [];
    const deps: Dependencies = {
      interfaces: () => [interfaceAddress(), interfaceAddress()],
      bind(options, handler) {
        binds.push([options.hostname, options.port]);
        return testBind(options, handler);
      },
    };
    const { value, output } = await captureInfo(() =>
      startLanWith(deps, { ...input, until: quit, silent: false })
    );
    await using service = value;
    expect(binds).to.eql([[PRIMARY, port], [LAN, port]]);
    const addr = `http://${LAN}:${port}/`;
    const local = `http://localhost:${port}/`;
    expect(service.status().urls).to.eql([{ href: local, label: 'root' }]);
    expect(service.status().details).to.eql([{ label: 'lan', value: addr }]);
    expect(output).to.have.length(1);
    expect(Cli.stripAnsi(output[0])).to.contain(addr).and.to.contain(local);
    expect(quit.observed).to.eql(true);
    quit.next({ reason: 'quit' });
    await withTimeout(service.finished, 'quit settles the service');
    expect(service.status().state).to.eql('stopped');
    expect(quit.observed).to.eql(false);
    assertReusable(port);
  });

  const collisions = [['loopback', PRIMARY, 1], ['LAN', TEST_LAN, 2]] as const;
  for (const [ingress, hostname, attempts] of collisions) {
    it(`${ingress} bind collision → no ready report, native cause retained, acquired sockets joined`, async () => {
      const { input, port } = await lanConfig();
      let binds = 0;
      let socketError: unknown;
      const deps: Dependencies = {
        ...NETWORK,
        bind(options, handler) {
          binds++;
          try {
            return testBind(options, handler);
          } catch (cause) {
            socketError = cause;
            throw cause;
          }
        },
      };
      const { value: [outcome], output } = await captureInfo(async () => {
        using _occupied = Deno.listen({ hostname, port });
        return await Promise.allSettled([startLanWith(deps, { ...input, silent: false })]);
      });
      if (outcome.status !== 'rejected') {
        await outcome.value.close();
        throw new Error('expected startup failure');
      }
      expect(output).to.eql([]);
      expect(binds).to.eql(attempts);
      expect(outcome.reason.message).to.contain(`${ingress} bind failed`);
      expect(outcome.reason.cause).to.equal(socketError);
      assertReusable(port);
    });
  }

  it('hot cancellation during config loading → rejects with the supplied reason before binding', async () => {
    const { input } = await lanConfig();
    const quit = Rx.subject<t.DisposeEvent>();
    const binds: (string | undefined)[] = [];
    const deps: Dependencies = {
      ...NETWORK,
      bind(options, handler) {
        binds.push(options.hostname);
        return testBind(options, handler);
      },
    };
    const { value: [result], output } = await captureInfo(async () => {
      const starting = startLanWith(deps, { ...input, until: [quit], silent: false });
      await Promise.resolve(); // Let startup enter its first asynchronous config read.
      quit.next({ reason: null });
      return await Promise.allSettled([starting]);
    });
    if (result.status === 'fulfilled') {
      await result.value.close();
      throw new Error('startup ignored the hot cancellation');
    }
    expect(result.reason).to.equal(null);
    expect(binds).to.eql([]);
    expect(output).to.eql([]);
    expect(quit.observed).to.eql(false);
  });

  it('cancellation during the primary bind → skip the LAN bind and join before rejecting', async () => {
    const { input, port } = await lanConfig();
    const controller = new AbortController();
    const reason = new Error('startup cancelled');
    const primary = heldCompletion();
    const binds: (string | undefined)[] = [];
    const deps: Dependencies = {
      ...NETWORK,
      bind(options, handler) {
        binds.push(options.hostname);
        const listener = testBind(options, handler);
        controller.abort(reason);
        return primary.wrap(listener);
      },
    };
    let settled = false;
    const result = Promise.allSettled([startLanWith(deps, { ...input, until: controller.signal })])
      .then(([outcome]) => {
        settled = true;
        return outcome;
      });
    try {
      await withTimeout(primary.shutdownDone, 'rollback closes the acquired socket');
      expect(binds).to.eql([PRIMARY]);
      assertReusable(port);
      await Time.wait(0);
      expect(settled, 'startup still owns the pending child completion').to.eql(false);
    } finally {
      primary.release();
      const outcome = await withTimeout(result, 'startup joins rollback');
      if (outcome.status === 'fulfilled') await outcome.value.close();
    }
    const outcome = await result;
    if (outcome.status !== 'rejected') throw new Error('expected startup cancellation');
    expect(outcome.reason).to.equal(reason);
  });

  it('deferred keyboard release fails → join recovery and report the original failure', async () => {
    const port = availablePort();
    const failure = new Error('Keyboard disposal failed.');
    const inputFinished = Promise.withResolvers<void>();
    const firstRelease = Promise.withResolvers<void>();
    const recoveryStarted = Promise.withResolvers<void>();
    const recovery = Promise.withResolvers<void>();
    let releaseFailure: Error | undefined;
    let released = false;
    const handle: t.Cli.Keyboard.Bind.Handle = {
      dispose() {},
      finished: inputFinished.promise,
      get releaseFailure() {
        return releaseFailure;
      },
    };
    const attempts: t.Cli.Keyboard.Bind.Handle[] = [];
    const children: ReturnType<Dependencies['bind']>[] = [];
    const service = await startLanWith({
      ...NETWORK,
      bind(options, handler) {
        const child = testBind(options, handler);
        children.push(child);
        return child;
      },
      keyboard: {
        bind: () => handle,
        async shutdown(input) {
          attempts.push(input);
          if (attempts.length === 1) {
            await firstRelease.promise;
            releaseFailure = failure;
            inputFinished.reject(failure);
          } else {
            recoveryStarted.resolve();
            await recovery.promise;
            released = true;
          }
          // A release retry can succeed and still report the original lifecycle failure.
          throw failure;
        },
      },
    }, { ...inlineConfig(port), keyboard: true });

    const closing = service.close();
    let settled = false;
    const outcomes = Promise.allSettled([closing, service.finished]);
    // Observe each promise separately: one pending promise must not hide an early settlement.
    for (const promise of [closing, service.finished]) {
      const markSettled = () => (settled = true);
      void promise.then(markSettled, markSettled);
    }
    try {
      expect(service.close()).to.equal(closing);
      firstRelease.resolve();
      await withTimeout(recoveryStarted.promise, 'keyboard release is retried');
      await withTimeout(
        Promise.all(children.map(({ finished }) => finished)),
        'both sockets close',
      );
      assertReusable(port);
      await Time.wait(0);
      expect(released).to.eql(false);
      expect(settled, 'both aggregate promises join keyboard recovery').to.eql(false);
      expect(service.status().state).to.eql('stopping');
      expect(service.close()).to.equal(closing);

      recovery.resolve();
      for (const outcome of await withTimeout(outcomes, 'keyboard recovery is joined')) {
        if (outcome.status !== 'rejected') throw new Error('expected keyboard failure');
        expect(outcome.reason).to.equal(failure);
      }
      expect(released).to.eql(true);
      expect(attempts).to.eql([handle, handle]);
      expect(service.status().state).to.eql('error');
    } finally {
      firstRelease.resolve();
      recovery.resolve();
      await withTimeout(outcomes, 'release test resources');
    }
  });

  for (const rejected of [false, true]) {
    it(`unexpected LAN ${rejected ? 'rejection' : 'fulfillment'} → stops and joins the sibling, then fails`, async () => {
      const { input, port } = await lanConfig();
      const finished = Promise.withResolvers<void>();
      const primary = heldCompletion();
      const lanShutdown = Promise.withResolvers<void>();
      const failure = new Error('child failure');
      let lanShutdowns = 0;
      const service = await startLanWith({
        ...NETWORK,
        bind(options, handler) {
          const server = testBind(options, handler);
          if (options.hostname === LAN) {
            return {
              addr: server.addr,
              finished: finished.promise,
              shutdown: async () => {
                lanShutdowns++;
                await server.shutdown();
                lanShutdown.resolve();
              },
            };
          }
          return primary.wrap(server);
        },
      }, input);
      let finishedSettled = false;
      const result = Promise.allSettled([service.finished]).then(([outcome]) => {
        finishedSettled = true;
        return outcome;
      });
      try {
        if (rejected) finished.reject(failure);
        else finished.resolve();
        await withTimeout(
          Promise.all([primary.shutdownDone, lanShutdown.promise]),
          'both shutdown calls finish without a caller',
        );
        assertReusable(port);
        const closing = service.close();
        expect(service.close()).to.equal(closing);
        let closeSettled = false;
        const closed = Promise.allSettled([closing]).then(([outcome]) => {
          closeSettled = true;
          return outcome;
        });
        await Time.wait(0);
        expect(finishedSettled, 'finished waits beyond shutdown()').to.eql(false);
        expect(closeSettled, 'close() waits for the same child completion').to.eql(false);
        expect(service.status().state).to.eql('stopping');

        primary.release();
        const outcome = await withTimeout(result, 'finished settles after the primary joins');
        if (outcome.status !== 'rejected') throw new Error('expected aggregate listener failure');
        expect(outcome.reason.message).to.contain('LAN listener stopped unexpectedly');
        expect(outcome.reason.cause).to.equal(rejected ? failure : undefined);
        expect(service.status().error?.message).to.contain('LAN listener stopped unexpectedly');
        expect(service.status().state).to.eql('error');
        expect([primary.shutdowns, lanShutdowns]).to.eql([1, 1]);
        expect(await withTimeout(closed, 'close joins child completion')).to.eql(outcome);
      } finally {
        primary.release();
        await withTimeout(Promise.allSettled([service.close()]), 'release both test sockets');
      }
    });
  }
});

/** Release the real socket normally, but let the test hold the child's reported completion. */
function heldCompletion() {
  const gate = Promise.withResolvers<void>();
  const shutdown = Promise.withResolvers<void>();
  let count = 0;
  return {
    shutdownDone: shutdown.promise,
    release: gate.resolve,
    get shutdowns() {
      return count;
    },
    wrap(server: ReturnType<Dependencies['bind']>): ReturnType<Dependencies['bind']> {
      return {
        addr: server.addr,
        finished: server.finished.then(() => gate.promise),
        async shutdown() {
          count++;
          await server.shutdown();
          shutdown.resolve();
        },
      };
    },
  };
}

Deno.test({
  name: 'HttpProxy.Lan → inline routes need no filesystem read authority',
  permissions: { read: false, net: [PRIMARY, `[${TEST_LAN}]`] },
  async fn() {
    const port = availablePort();
    await using service = await startLanWith(NETWORK, inlineConfig(port));
    expect(service.status().details).to.eql([{ label: 'lan', value: `http://${LAN}:${port}/` }]);
  },
});

function inlineConfig(port: number): t.HttpProxy.Lan.StartArgs {
  return {
    interface: INTERFACE,
    hostname: PRIMARY,
    port,
    strictPort: true,
    root: { target: 'http://127.0.0.1:4040/' },
    silent: true,
  };
}
