import { afterAll, beforeAll, c, describe, DomMock, expect, it, slug } from '../../-test.ts';
import { LocalStorage } from '../mod.ts';

describe('LocalStorage.ns', () => {
  DomMock.init({ beforeAll, afterAll });

  type T = { count: number; msg?: string };
  const prefix = `test-${slug()}`;

  it('cleans prefix', () => {
    const ns = LocalStorage.ns<T>('foo/bar////');
    console.info(c.bold(c.cyan('\nLocalStorage.ns<T>:\n')), ns, '\n');
    expect(ns.namespace).to.eql('foo/bar');
  });

  it('stored empty projection → undefined, distinct from a missing key', () => {
    const fresh = () => LocalStorage.ns<T>(prefix);
    const key = `${prefix}/msg`;
    expect(fresh().get('msg', 'fallback')).to.eql('fallback');
    fresh().put('msg', undefined);
    expect(localStorage.getItem(key)).to.eql('{}');
    expect(fresh().get('msg', 'fallback')).to.eql(undefined);
    fresh().put('msg', '[Circular]');
    expect(() => fresh().put('msg', 1n as never)).to.throw();
    expect(localStorage.getItem(key)).to.eql('{"value":"[Circular]"}');
    expect(fresh().get('msg', 'fallback')).to.eql('[Circular]');
    fresh().delete('msg');
  });

  it('object: set/get', () => {
    const ns = LocalStorage.ns<T>(prefix);
    const local = ns.object({ count: 0 });
    expect(local.count).to.eql(0);
    expect(local.msg).to.eql(undefined);

    local.count = 456;
    local.msg = 'hello';

    expect(local.count).to.eql(456);
    expect(local.msg).to.eql('hello');
  });
});
