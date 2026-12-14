import { describe, expect, it } from '../-test.ts';
import { Json } from './mod.ts';

describe('Json', () => {
  describe('Json.stringify', () => {
    it('shared data → every occurrence retains its own keys and literal text', () => {
      const child = { ['__proto__']: '[Circular]', n: -0 };
      expect(Json.stringify([child, child, null, true])).to.eql(
        '[{"__proto__":"[Circular]","n":0},{"__proto__":"[Circular]","n":0},null,true]',
      );
    });

    it('shared child → capture each own data property once, never reread through getters', () => {
      let reads = 0;
      const child = new Proxy({ n: 0 }, {
        get() {
          throw new Error('unexpected property read');
        },
        getOwnPropertyDescriptor() {
          return { configurable: true, enumerable: true, value: ++reads };
        },
      });
      expect(Json.stringify({ a: child, b: child })).to.eql('{"a":{"n":1},"b":{"n":1}}');
      expect(reads).to.eql(1);
    });

    it('indentation → JSON whitespace only, without a final LF', () => {
      expect(Json.stringify({ n: 1 }, 2)).to.eql('{\n  "n": 1\n}');
      expect(Json.stringify([false], '\t')).to.eql('[\n\tfalse\n]');
      expect(() => Json.stringify([1], '\u00a0')).to.throw();
    });

    it('non-data inputs → refuse instead of omitting or substituting', () => {
      const cycle: unknown[] = [];
      cycle.push({ cycle });
      const primitives = [undefined, NaN, Infinity, -Infinity, 1n, Symbol(), () => 0];
      const containers = [cycle, { n: undefined }, [undefined], Array(1)];
      const instances = [new Date(), new Uint8Array()];
      const properties = [
        { [Symbol()]: 1 },
        Object.assign([1], { extra: true }),
        Object.defineProperty({}, 'hidden', { value: 1 }),
      ];
      for (const value of [...primitives, ...containers, ...instances, ...properties]) {
        expect(() => Json.stringify(value)).to.throw();
      }
    });

    it('accessors and executable toJSON → refuse without calling user code', () => {
      let calls = 0;
      const hook = () => ++calls;
      const inputs = [
        { toJSON: hook },
        Object.defineProperty({}, 'value', { enumerable: true, get: hook }),
        Object.defineProperty([1], '0', { get: hook }),
        Object.defineProperty({}, Symbol.toStringTag, { get: hook }),
      ];
      for (const value of inputs) expect(() => Json.stringify(value)).to.throw();
      expect(calls).to.eql(0);
    });
  });

  describe('Json.parse', () => {
    it('parses simple values', () => {
      const test = (input: any) => {
        const text = Json.stringify(input);
        const res = Json.parse(text, input);
        expect(res).to.eql(input);
      };
      test(true);
      test('hello');
      test(123);
      test([123]);
      test({ msg: 123 });
      test(null);
    });

    it('param types (variants)', () => {
      type T = { foo: number };
      const obj: T = { foo: 123 };
      const text = Json.stringify(obj);

      const a = Json.parse<T>(text);
      const b = Json.parse<T>(text, { foo: 0 });

      expect(a?.foo).to.eql(123);
      expect(b.foo).to.eql(123);
    });

    it('undefined: returns default value', () => {
      const obj = { foo: 123 };
      const res1 = Json.parse(undefined, obj);
      const res2 = Json.parse(undefined, () => obj);
      expect(res1).to.equal(obj);
      expect(res2).to.equal(obj);
    });

    it('throws', () => {
      const fn = () => Json.parse(`$-FAIL`, {});
      expect(fn).to.throw(/Unexpected token/);
    });
  });

  describe('Json.safeParse', () => {
    it('parses simple values', () => {
      const test = (input: any) => {
        const text = Json.stringify(input);
        const res = Json.safeParse(text, input);
        expect(res.ok).to.eql(true);
        expect(res.data).to.eql(input);
        expect(res.error).to.eql(undefined);
      };
      test(true);
      test('hello');
      test(123);
      test([123]);
      test({ msg: 123 });
      test(null);
    });

    it('undefined: returns default value', () => {
      const obj = { foo: 123 };
      const res1 = Json.safeParse(undefined, obj);
      const res2 = Json.safeParse(undefined, () => obj);

      expect(res1.ok).to.equal(true);
      expect(res2.ok).to.equal(true);

      expect(res1.data).to.equal(obj);
      expect(res2.data).to.equal(obj);

      expect(res1.error).to.eql(undefined);
      expect(res2.error).to.eql(undefined);
    });

    it('param types (variants)', () => {
      type T = { foo: number };
      const obj: T = { foo: 123 };
      const text = Json.stringify(obj);

      const a = Json.safeParse<T>(text);
      const b = Json.safeParse<T>(text, { foo: 0 });

      expect(a.data?.foo).to.eql(123);
      expect(b.data.foo).to.eql(123);
    });

    it('returns error', () => {
      const res = Json.safeParse(`$-FAIL`, {});
      expect(res.ok).to.eql(false);
      expect(res.data).to.eql(undefined);

      const err = res.error!;
      expect(err.message).to.include('Failed while parsing JSON');
      expect(err.cause?.message).to.include(`Unexpected token '$', "$-FAIL" is not valid JSON`);
      expect(err.cause?.name).to.eql('SyntaxError');
    });
  });

  describe('Json.parse (jsonc)', () => {
    it('parses JSONC with comments', () => {
      const text = `{
        // comment
        "foo": 123,
        "bar": "baz"
      }`;
      const res = Json.parse<{ foo: number; bar: string }>(
        text,
        { foo: 0, bar: '' },
        { jsonc: true },
      );
      expect(res?.foo).to.eql(123);
      expect(res?.bar).to.eql('baz');
    });

    it('throws on invalid JSONC', () => {
      const fn = () => Json.parse(`$-FAIL`, {}, { jsonc: true });
      expect(fn).to.throw();
    });
  });

  describe('Json.safeParse (jsonc)', () => {
    it('parses JSONC with comments', () => {
      const text = `{
        // comment
        "foo": 123
      }`;
      const res = Json.safeParse<{ foo: number }>(text, { foo: 0 }, { jsonc: true });
      expect(res.ok).to.eql(true);
      expect(res.data?.foo).to.eql(123);
      expect(res.error).to.eql(undefined);
    });

    it('returns error on invalid JSONC', () => {
      const res = Json.safeParse(`$-FAIL`, {}, { jsonc: true });
      expect(res.ok).to.eql(false);
      expect(res.data).to.eql(undefined);
      const err = res.error!;
      expect(err.message).to.include('Failed while parsing JSONC');
      expect(err.cause?.name).to.eql('SyntaxError');
    });
  });
});
