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

/** Return the thrown value unchanged, including undefined; normal return fails the test. */
function captureThrow(fn: () => void): unknown {
  try {
    fn();
  } catch (error) {
    return error;
  }
  throw new Error('Expected callback to throw');
}
