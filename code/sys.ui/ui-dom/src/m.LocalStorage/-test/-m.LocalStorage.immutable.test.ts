import { afterAll, beforeAll, c, describe, DomMock, expect, it, slug } from '../../-test.ts';
import { LocalStorage } from '../mod.ts';

describe('LocalStorage.immutable', () => {
  DomMock.init({ beforeAll, afterAll });

  type T = { count: number; msg?: string };

  it('create → change → (saved)', () => {
    const key = `test-${slug()}`;

    expect(localStorage.getItem(key)).to.eql(null);
    const initial: T = { count: 0 };

    const state = LocalStorage.immutable(key, initial);
    console.info(c.bold(c.cyan('\nLocalStorage.immutable<T>:\n')), state, '\n');

    expect(state.current).to.eql(initial);
    expect(localStorage.getItem(key)).to.eql('{"count":0}');

    state.change((d) => d.count++);
    expect(localStorage.getItem(key)).to.eql('{"count":1}');
    expect(state.current).to.eql({ count: 1 });

    state.change((d) => (d.msg = '👋'));
    expect(localStorage.getItem(key)).to.eql('{"count":1,"msg":"👋"}');
    expect(state.current).to.eql({ count: 1, msg: '👋' });
  });

  it('create → existing "undefined" value (unparsable JSON, does not fail)', () => {
    const key = `test-${slug()}`;
    localStorage.setItem(key, 'undefined');

    const a = LocalStorage.immutable(key, { count: 123 });
    expect(a.current).to.eql({ count: 123 });

    const b = LocalStorage.immutable(key, { count: 0 });
    expect(b.current).to.eql({ count: 123 });
  });

  it('create → reset (to defaults)', () => {
    const initial: T = { count: 0 };
    const key = `test-${slug()}`;
    const store = LocalStorage.immutable<T>(key, initial);

    let fired = 0;
    store.events().$.subscribe(() => fired++);

    expect(store.current).to.eql({ count: 0 });
    store.change((d) => {
      d.count = 1234;
      d.msg = 'hello-👋';
    });
    expect(store.current).to.eql({ count: 1234, msg: 'hello-👋' });

    // Reset (prior initial):
    fired = 0;
    store.reset();
    expect(fired).to.eql(1);
    expect(store.current).to.eql(initial);
    expect(localStorage.getItem(key)).to.eql('{"count":0}');

    // Reset (new initial):
    const updated: T = { count: 123 };
    store.reset(updated);
    expect(store.current).to.eql(updated);
    expect(localStorage.getItem(key)).to.eql('{"count":123}');

    store.change((d) => (d.count = 888));
    store.reset(); // NB: the new initial value is used.
    expect(store.current).to.eql(updated);
    expect(localStorage.getItem(key)).to.eql('{"count":123}');
  });

  it('multi-instance (singleton)', () => {
    const initial: T = { count: 0 };
    const key = `test-${slug()}`;
    const a = LocalStorage.immutable(key, initial);
    const b = LocalStorage.immutable(key, initial);
    const c = LocalStorage.immutable(`test-${slug()}`, initial);

    expect(a).to.equal(b);
    expect(a).to.not.equal(c);

    expect(a.current).to.eql(initial);
    expect(a.current).to.eql(b.current);

    a.change((d) => (d.count = 1234));
    expect(a.current.count).to.eql(1234);
    expect(a.current).to.eql(b.current);
  });
});
