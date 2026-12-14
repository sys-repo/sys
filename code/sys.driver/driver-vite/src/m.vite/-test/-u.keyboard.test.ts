import { describe, expect, it, Rx, Time } from '../../-test.ts';
import { readyScreenFixture } from './u.fixture.keyboard-screen.ts';
import { expectPending, failureOf, keyboardFixture, within } from './u.fixture.keyboard.ts';

const RELEASE_ERROR = 'Keyboard disposal failed.';

describe('Vite.dev keyboard', () => {
  for (const firstGate of ['bootstrap', 'input'] as const) {
    it(`shared session: buffered open → Ctrl+C; ${firstGate} cleanup alone cannot permit exit`, async () => {
      await using fixture = await keyboardFixture({ holdCleanup: true });
      expect(fixture.acquisitions).to.eql(0);
      const listenFirst = firstGate === 'bootstrap';
      const first = fixture.run(listenFirst ? 'listen' : 'keyboard');
      const second = fixture.run(listenFirst ? 'keyboard' : 'listen');
      await fixture.whenBound();

      fixture.emit('xo');
      await fixture.whenOpened();
      expect(fixture.opens).to.eql([fixture.server.url]);
      expect(fixture.acquisitions).to.eql(1);
      fixture.emit('\x03');
      await fixture.whenBothStop();

      fixture.release[firstGate]();
      await Time.wait(0);
      expect(fixture.exits).to.eql([]);
      fixture.release[firstGate === 'bootstrap' ? 'input' : 'bootstrap']();
      await within(Promise.all([first, second]));
      expect(fixture.opens).to.eql([fixture.server.url]);
      expect(fixture.bootstrapDisposals).to.eql(1);
      expect(fixture.exits).to.eql([0]);
      fixture.assertReleased();
    });
  }

  it('preserves modified open, exact redraw, and plain q', async () => {
    let redraws = 0;
    await using fixture = await keyboardFixture({ redraw: () => redraws++ });
    const { finished } = await fixture.start('keyboard');
    fixture.emit('R\x12\x1br'); // Shift+r, Ctrl+r, and Meta+r are not redraw commands.
    fixture.emit('\x0f'); // Ctrl+o drains the preceding keys.
    await fixture.whenOpened();
    expect(redraws).to.eql(0);
    fixture.emit('rq');
    await within(finished);
    expect(fixture.opens).to.eql([fixture.server.url]);
    expect(redraws).to.eql(1);
    expect(fixture.exits).to.eql([0]);
  });

  it('marks the same resolved Local URL on the ready screen, redraw, and open', async () => {
    const local = 'http://127.0.0.1:1235/';
    const network = 'http://192.0.2.1:1235/';
    const later = 'http://localhost:1236/';
    const screen = readyScreenFixture({ port: 1234, local, network });
    await using fixture = await keyboardFixture({ launch: screen.launch });
    expect(screen.startup).to.include('http://localhost:1234/');
    expect(screen.startup).not.to.include('⦿');
    expect(fixture.server.url).to.eql(local);
    const ready = screen.frame;
    expect(ready).not.to.include('http://localhost:1234/');

    const { finished } = await fixture.start('keyboard');
    screen.setWidth(60);
    screen.log(`Local: ${later}`);
    fixture.emit('ro');
    const opened = await fixture.whenOpened();
    expect(opened).to.eql(local);
    const redraw = screen.frame;
    expect(redraw).to.include(`out  Local: ${later}`);
    for (const frame of [ready, redraw]) {
      expect(markedRows(frame)).to.eql([`⦿  ${opened}`]);
      expect(frame).to.include(`out  Local: ${local}`);
      expect(frame).to.include(`out  Network: ${network}`);
    }
    await within(Promise.all([fixture.server.dispose(), finished]));
  });

  it('raw reporter → r is inert and q still quits', async () => {
    let redraws = 0;
    await using fixture = await keyboardFixture({ reporter: 'raw', redraw: () => redraws++ });
    const { finished } = await fixture.start('listen');
    fixture.emit('ro');
    await fixture.whenOpened();
    fixture.emit('q');
    await within(finished);
    expect(redraws).to.eql(0);
    expect(fixture.opens).to.eql([fixture.server.url]);
    expect(fixture.exits).to.eql([0]);
  });

  for (const key of ['q', '\x03', 'o', 'r']) {
    it(`external disposal wins over queued ${JSON.stringify(key)}`, async () => {
      let redraws = 0;
      await using fixture = await keyboardFixture({ redraw: () => redraws++ });
      const entries = [fixture.run('listen'), fixture.run('keyboard')];
      await fixture.whenBound();
      const reasons: unknown[] = [];
      fixture.server.dispose$.subscribe(({ payload }) => reasons.push(payload.reason));
      fixture.emit(key);
      await within(Promise.all([fixture.server.dispose('external'), ...entries]));
      expect(reasons).to.eql(['external', 'external']);
      expect(fixture.opens).to.eql([]);
      expect(fixture.exits).to.eql([]);
      expect(redraws).to.eql(0);
    });
  }

  for (const failRelease of [undefined, 'error'] as const) {
    it(`public disposal joins idle terminal release (${failRelease ? 'failure' : 'success'})`, async () => {
      await using fixture = await keyboardFixture({ failRelease, holdCleanup: true });
      const { finished } = await fixture.start('listen');
      const disposal = fixture.server.dispose('external');
      expect(fixture.server[Symbol.asyncDispose]()).to.equal(disposal);
      await fixture.whenBothStop();
      fixture.release.bootstrap();
      await expectPending(disposal);
      expect(fixture.server.disposed).to.eql(false);
      fixture.release.input();
      if (failRelease) await expectReleaseFailures([disposal, finished]);
      else await within(Promise.all([disposal, finished]));
      expect(fixture.exits).to.eql([]);
      fixture.assertReleased();
    });
  }

  it('disposal reentered during acquisition joins release even if bootstrap cleanup fails first', async () => {
    const cleanupFailure = new Error('bootstrap cleanup failed');
    const disposing = Promise.withResolvers<void>();
    await using fixture = await keyboardFixture({
      cleanupFailure,
      holdCleanup: true,
      onBind: () => disposing.resolve(fixture.server.dispose('during bind')),
    });
    const run = fixture.run('listen');
    await fixture.whenBothStop();
    fixture.release.bootstrap();
    await expectPending(disposing.promise);
    fixture.release.input();
    expect(await failureOf(disposing.promise)).to.equal(cleanupFailure);
    expect(await failureOf(run)).to.equal(cleanupFailure);
    expect(fixture.exits).to.eql([]);
    fixture.assertReleased();
  });

  it('calls at disposal start and after disposal do not acquire stdin', async () => {
    await using fixture = await keyboardFixture({ holdCleanup: true });
    const reentered = Promise.withResolvers<Promise<void>[]>();
    fixture.server.dispose$.pipe(Rx.take(1)).subscribe(() => {
      reentered.resolve([fixture.run('listen'), fixture.run('keyboard')]);
    });
    const disposal = fixture.server.dispose();
    const runs = await within(reentered.promise);
    await Time.wait(0);
    expect(fixture.acquisitions).to.eql(0);
    fixture.release.bootstrap();
    await within(Promise.all([disposal, ...runs]));
    await within(fixture.run('keyboard'));
    expect(fixture.acquisitions).to.eql(0);
    expect(fixture.exits).to.eql([]);
  });

  it('non-TTY listen waits through server disposal', async () => {
    await using fixture = await keyboardFixture({ terminal: false, holdCleanup: true });
    const run = fixture.run('listen');
    await expectPending(run);
    const disposal = fixture.server.dispose();
    await fixture.whenBootstrapStops();
    await expectPending(run);
    fixture.release.bootstrap();
    await within(Promise.all([run, disposal]));
    expect(fixture.exits).to.eql([]);
  });

  for (const failedGate of ['server', 'input'] as const) {
    it(`quit with failed ${failedGate} cleanup rejects without a successful exit`, async () => {
      const cleanupFailure = new Error('server cleanup failed');
      await using fixture = await keyboardFixture({
        cleanupFailure: failedGate === 'server' ? cleanupFailure : undefined,
        failRelease: failedGate === 'input' ? 'error' : undefined,
      });
      const { finished } = await fixture.start('keyboard');
      fixture.emit('q');
      const cause = await failureOf(finished);
      if (failedGate === 'server') expect(cause).to.equal(cleanupFailure);
      else expect(cause).to.have.property('message', RELEASE_ERROR);
      expect(fixture.exits).to.eql([]);
      fixture.assertReleased();
    });
  }

  it('quit preserves a recovered synchronous release failure', async () => {
    await using fixture = await keyboardFixture({ failRelease: 'data', holdCleanup: true });
    const entries = [fixture.run('listen'), fixture.run('keyboard')];
    const binding = await fixture.whenBound();
    if (!binding) throw new Error('Expected terminal binding');
    fixture.emit('q');
    await fixture.whenBothStop();
    await Time.wait(0); // Both stop requests precede completion of the native pause barrier.
    fixture.release.bootstrap();
    fixture.release.input();
    await within(binding.finished); // The binding recovered; its retained failure must still win.
    expect(binding.releaseFailure).to.have.property('message', RELEASE_ERROR);
    await expectReleaseFailures(entries);
    expect(fixture.exits).to.eql([]);
    fixture.assertReleased();
  });

  it('redraw and cleanup throw → surface the original redraw failure', async () => {
    const redrawFailure = new Error('ENOTTY redraw failed');
    await using fixture = await keyboardFixture({
      redraw() {
        throw redrawFailure;
      },
      cleanupFailure: new Error('server cleanup failed'),
      failRelease: 'error',
    });
    const { finished } = await fixture.start('listen');
    fixture.emit('r');
    expect(await failureOf(finished)).to.equal(redrawFailure);
    expect(fixture.bootstrapDisposals).to.eql(1);
    expect(fixture.exits).to.eql([]);
    fixture.assertReleased();
  });
});

function markedRows(frame: string) {
  return frame.split('\n').filter((row) => row.includes('⦿')).map((row) => row.trim());
}

async function expectReleaseFailures(entries: Promise<void>[]) {
  for (const entry of entries) {
    expect(await failureOf(entry)).to.have.property('message', RELEASE_ERROR);
  }
}
