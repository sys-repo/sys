import { describe, Dispose, expect, it } from './common.ts';

describe('Dispose.stack', () => {
  it('closes an empty stack and rejects late registration', () => {
    const stack = Dispose.stack();
    expect(stack.disposed).to.eql(false);
    stack.dispose();
    expect(stack.disposed).to.eql(true);
    expect(() => stack.defer(() => expect.fail('late callback ran'))).to.throw(ReferenceError);
    stack.dispose();
  });

  it('does not run mapped functions when used as an allocator', () => {
    const jobs = [() => {
      throw new Error('Allocation ran a job');
    }];
    const [owner] = jobs.map(Dispose.stack);
    expect(owner.disposed).to.equal(false);
  });

  it('drains in reverse order and is closed before any callback runs', () => {
    const stack = Dispose.stack();
    const calls: string[] = [];
    stack.defer(() => calls.push('first'));
    stack.defer(() => {
      calls.push('last:start');
      expect(stack.disposed).to.eql(true);
      expect(() => stack.defer(() => calls.push('late'))).to.throw(ReferenceError);
      stack.dispose();
      calls.push('last:end');
    });

    stack.dispose();
    stack.dispose();
    expect(calls).to.eql(['last:start', 'last:end', 'first']);
  });

  for (const failure of [new Error('cleanup failure'), undefined]) {
    it(`rethrows a lone failure unchanged (${String(failure)}) and continues draining`, () => {
      const stack = Dispose.stack();
      const calls: string[] = [];
      stack.defer(() => calls.push('after failure'));
      stack.defer(() => {
        calls.push('failure');
        throw failure;
      });

      expect(captureThrow(stack.dispose)).to.equal(failure);
      expect(stack.disposed).to.eql(true);
      stack.dispose();
      expect(calls).to.eql(['failure', 'after failure']);
    });
  }

  it('preserves multiple failures in callback execution order', () => {
    const stack = Dispose.stack();
    const first = new Error('first registered');
    const last = { message: 'last registered' };
    stack.defer(() => {
      throw first;
    });
    stack.defer(() => {
      throw undefined;
    });
    stack.defer(() => {
      throw last;
    });

    const error = captureThrow(stack.dispose);
    if (!(error instanceof AggregateError)) throw new Error('Expected AggregateError');
    const errors = error.errors;
    expect(errors).to.have.length(3);
    expect(errors[0]).to.equal(last);
    expect(errors[1]).to.equal(undefined);
    expect(errors[2]).to.equal(first);
  });
});

describe('Dispose.stackWith', () => {
  it('leaves cleanup pending until the caller invokes the detached disposer', () => {
    let calls = 0;
    const { dispose } = Dispose.stackWith((defer) => {
      defer(() => calls++);
    });
    expect(calls).to.equal(0);
    dispose();
    dispose();
    expect(calls).to.equal(1);
  });

  it('rolls back partial setup without losing either failure', () => {
    const setup = new Error('setup');
    const cleanup = new Error('cleanup');
    const failure = captureThrow(() => {
      Dispose.stackWith((defer) => {
        defer(() => {
          throw cleanup;
        });
        throw setup;
      });
    });
    if (!(failure instanceof AggregateError)) throw new Error('Expected AggregateError');
    expect(failure.errors).to.have.length(2);
    expect(failure.errors[0]).to.equal(setup);
    expect(failure.errors[1]).to.equal(cleanup);
  });
});

/** Return the thrown value unchanged, including undefined; normal return fails the test. */
function captureThrow(fn: () => void): unknown {
  try {
    fn();
  } catch (error) {
    return error;
  }
  throw new Error('Expected callback to throw');
}
