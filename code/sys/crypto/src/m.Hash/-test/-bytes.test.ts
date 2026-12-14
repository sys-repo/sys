import { describe, expect, it } from '../../-test.ts';
import { Hash } from '../mod.ts';

describe('Hash byte admission', () => {
  for (const algorithm of ['sha1', 'sha256'] as const) {
    const hash = Hash[algorithm];

    it(`${algorithm}: refuses implicit conversions and forged views`, () => {
      const bytes = new Uint8Array([1, 2]);
      const values = {
        undefined,
        null: null,
        number: 42,
        array: [1, 2],
        record: { bytes: 2 },
        'raw buffer': bytes.buffer,
        'DataView': new DataView(bytes.buffer),
        'other typed array': new Uint8ClampedArray(bytes.buffer),
        'impostor': Object.create(Uint8Array.prototype),
        'proxy': new Proxy(bytes, {}),
      };
      for (const [name, input] of Object.entries(values)) {
        expect(() => Reflect.apply(hash, undefined, [input]), name).to.throw(
          TypeError,
          'Expected a string or Uint8Array',
        );
      }
    });

    it(`${algorithm}: callers must choose text or a byte view`, () => {
      // @ts-expect-error A structured value has no default representation.
      expect(() => hash({ item: 'abc' })).to.throw(TypeError);
      // @ts-expect-error A raw buffer does not select a byte range.
      expect(() => hash(new ArrayBuffer(0))).to.throw(TypeError);
      // @ts-expect-error Absent data is not an empty input.
      expect(() => hash(undefined)).to.throw(TypeError);
    });

    it(`${algorithm}: refuses shared, resizable and detached backing`, () => {
      const buffer = new ArrayBuffer(0);
      const detached = new Uint8Array(buffer);
      structuredClone(buffer, { transfer: [buffer] });
      const shared = new Uint8Array(new SharedArrayBuffer(3));
      const resizable = new Uint8Array(new ArrayBuffer(3, { maxByteLength: 6 }));
      for (const bytes of [shared, resizable, detached]) {
        expect(() => hash(bytes)).to.throw(TypeError, 'Expected a fixed, attached ArrayBuffer');
      }
    });

    it(`${algorithm}: uses the intrinsic byte range, not shadowed view metadata`, () => {
      const bytes = new Uint8Array([9, 97, 98, 99, 9]).subarray(1, 4);
      const fail = () => {
        throw new Error('Read caller-controlled byte metadata');
      };
      Object.defineProperties(bytes, {
        buffer: { get: fail },
        length: { get: fail },
        byteOffset: { get: fail },
        byteLength: { get: fail },
      });
      expect(hash(bytes)).to.eql(hash('abc'));
    });

    it(`${algorithm}: lone surrogates encode as replacement bytes without normalization`, async () => {
      const sha = algorithm === 'sha1' ? 'SHA-1' : 'SHA-256';
      const bytes = new Uint8Array([0xef, 0xbf, 0xbd, 0x65, 0xcc, 0x81]);
      const expected = await crypto.subtle.digest(sha, bytes);
      const base64 = btoa(String.fromCharCode(...new Uint8Array(expected)));
      expect(hash('\ud800e\u0301', { encoding: 'base64' })).to.eql(`${algorithm}-${base64}`);
    });
  }
});

describe('Hash.toHex', () => {
  it('empty bytes → empty text', () => {
    expect(Hash.toHex(new Uint8Array())).to.eql('');
  });

  it('preserves byte order, leading zeros, and lowercase hex digits', () => {
    const bytes = new Uint8Array([0, 1, 15, 16, 128, 255]);
    expect(Hash.toHex(bytes)).to.eql('00010f1080ff');
  });
});
