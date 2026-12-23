import { describe, expect, expectTypeOf, Is, it, type t } from '../../../-test.ts';
import { KeyValue } from '../mod.ts';

describe('KeyValue.fromObject', () => {
  it('undefined or empty object → no rows', () => {
    expect(KeyValue.fromObject(undefined)).to.eql([]);
    expect(KeyValue.fromObject({})).to.eql([]);
  });

  it('formats values as text in insertion order', () => {
    const items = KeyValue.fromObject({
      s: 'str',
      n: 42,
      b: false,
      g: 123n,
      a: [1, 2],
      o: { x: 1 },
      u: undefined,
      nil: null,
    });
    expectTypeOf(items).toEqualTypeOf<t.KeyValue.Item[]>();
    expect(items).to.eql([
      { kind: 'row', k: 's', v: 'str' },
      { kind: 'row', k: 'n', v: '42' },
      { kind: 'row', k: 'b', v: 'false' },
      { kind: 'row', k: 'g', v: '123' },
      { kind: 'row', k: 'a', v: '[1,2]' },
      { kind: 'row', k: 'o', v: '{"x":1}' },
      { kind: 'row', k: 'u', v: 'undefined' },
      { kind: 'row', k: 'nil', v: 'null' },
    ]);
  });

  it('filters by key and value, keeping the default formatter', () => {
    const options: t.KeyValue.FromObject.Options = {
      filter: (key, value) => key !== 'skip' && Is.number(value) && value > 0,
    };
    const items = KeyValue.fromObject({ a: 0, b: 1, skip: 3, c: 2 }, options);
    expect(items).to.eql([{ kind: 'row', k: 'b', v: '1' }, { kind: 'row', k: 'c', v: '2' }]);
  });

  it('passes the original values to a custom formatter', () => {
    const items = KeyValue.fromObject({ a: 1, b: 'x' }, {
      format: (v) => Is.number(v) ? v + 1 : `v:${v}`,
    });
    expect(items).to.eql([{ kind: 'row', k: 'a', v: 2 }, { kind: 'row', k: 'b', v: 'v:x' }]);
  });
});
