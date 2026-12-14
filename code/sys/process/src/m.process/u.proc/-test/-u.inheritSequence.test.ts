import { Fs } from '@sys/fs';
import { describe, expect, it } from '../../../-test.ts';
import { ProcessTest } from '../../-test/u.fixture.ts';
import type { t } from '../../common.ts';
import { Process } from '../../mod.ts';
import { inheritSequenceWith } from '../u.inherit.ts';

const missing = { cmd: '/missing/process-inherit-sequence-command', args: [] };

describe('Process.inheritSequence', () => {
  it('empty sequence → zero', async () => {
    expect(await Process.inheritSequence([])).to.eql(0);
  });

  it('success → each child can use the result of the previous child', async () => {
    const { absolute: cwd } = await Fs.makeTempDir({ prefix: 'inherit-sequence-' });
    try {
      const code = await Process.inheritSequence([
        { cwd, cmd: 'mkdir', args: ['first'] },
        { cwd, cmd: 'mkdir', args: ['first/second'] },
      ]);
      expect(code).to.eql(0);
      expect((await Fs.stat(Fs.join(cwd, 'first/second')))?.isDirectory).to.eql(true);
    } finally {
      await Fs.remove(cwd);
    }
  });

  it('first nonzero exit → forward the native code', async () => {
    const code = await Process.inheritSequence([
      { args: ProcessTest.evalArgs('Deno.exit(0)') },
      { args: ProcessTest.evalArgs('Deno.exit(23)') },
      missing,
    ]);
    expect(code).to.eql(23);
  });

  it('signal exit → same code as inherit', async () => {
    const terminate = { cmd: 'sh', args: ['-c', 'kill -TERM $$'] };
    const status = await Process.inherit(terminate);
    expect(status.signal).to.eql('SIGTERM');
    expect(await Process.inheritSequence([terminate, missing])).to.eql(status.code);
  });

  it('missing executable → rejects, not an exit code', async () => {
    const error = await ProcessTest.catchError(() => Process.inheritSequence([missing]));
    expect(error).to.be.instanceOf(Deno.errors.NotFound);
  });
});

describe('Process.inheritSequence invocation order', () => {
  const first = { args: ['first'] };
  const second = { args: ['second'] };
  const commands = [first, second];
  const success = { code: 0, success: true, signal: null };

  it('pending first result → do not invoke the second command until the first exits', async () => {
    const status = Promise.withResolvers<t.Process.InheritOutput>();
    const calls: t.Process.InvokeArgs[] = [];
    const result = inheritSequenceWith(commands, (command) => {
      calls.push(command);
      return command === first ? status.promise : Promise.resolve(success);
    });

    await Promise.resolve();
    const pendingCalls = [...calls];
    status.resolve(success);
    const code = await result;

    expect(pendingCalls, 'invocations while the first status is pending').to.eql([first]);
    expect(calls).to.eql(commands);
    expect(code).to.eql(0);
  });

  it('nonzero or signal exit → return the exact code and do not invoke the next command', async () => {
    const failures: readonly t.Process.InheritOutput[] = [
      { code: 23, success: false, signal: null },
      { code: 143, success: false, signal: 'SIGTERM' },
    ];
    for (const status of failures) {
      const calls: t.Process.InvokeArgs[] = [];
      const code = await inheritSequenceWith(commands, (command) => {
        calls.push(command);
        return Promise.resolve(command === first ? status : success);
      });
      expect(code).to.eql(status.code);
      expect(calls).to.eql([first]);
    }
  });

  it('spawn rejection → preserve the error and do not invoke the next command', async () => {
    const failure = new Error('failed to spawn');
    const calls: t.Process.InvokeArgs[] = [];
    const error = await ProcessTest.catchError(() =>
      inheritSequenceWith(commands, (command) => {
        calls.push(command);
        return command === first ? Promise.reject(failure) : Promise.resolve(success);
      })
    );
    expect(error).to.equal(failure);
    expect(calls).to.eql([first]);
  });
});
