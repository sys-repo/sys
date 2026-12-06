import { describe, expect, it } from '../../-test.ts';
import { Hash } from '../../m.Hash/mod.ts';
import { CompositeHash } from '../mod.ts';

describe('CompositeHash.builder', () => {
  it('create → independent empty builders', () => {
    const a = CompositeHash.builder();
    const b = CompositeHash.builder();
    expect(a).to.not.equal(b);
    expect(a.digest).to.eql('');
    expect(a.parts).to.eql({});
    expect(a.length).to.eql(0);
  });

  it('initial options → populate the builder', () => {
    const hash = CompositeHash.builder({
      initial: [
        { key: 'foo', value: '1' },
        { key: 'bar', value: '2' },
      ],
    });
    expect(hash.length).to.eql(2);
    expect(hash.parts['foo']).to.eql(`${Hash.sha256('1')}:size=1`);
    expect(hash.parts['bar']).to.eql(`${Hash.sha256('2')}:size=1`);
  });

  it('initial array shorthand → populate the builder', () => {
    const hash = CompositeHash.builder([
      { key: 'foo', value: '1' },
      { key: 'bar', value: '2' },
    ]);
    expect(hash.length).to.eql(2);
    expect(hash.parts['foo']).to.eql(`${Hash.sha256('1')}:size=1`);
    expect(hash.parts['bar']).to.eql(`${Hash.sha256('2')}:size=1`);
  });

  it('algo → exposes the default or selected hash function', () => {
    const algo = () => 'sha256-1234';
    const a = CompositeHash.builder();
    const b = CompositeHash.builder({ algo: 'sha1' });
    const c = CompositeHash.builder({ algo: 'sha256' });
    const d = CompositeHash.builder({ algo });

    expect(a.algo).to.eql('sha256');
    expect(b.algo).to.eql('sha1');
    expect(c.algo).to.eql('sha256');
    expect(d.algo).to.eql(algo);
  });

  it('add/remove → overwrite existing keys and ignore missing removals', () => {
    const hash = CompositeHash.builder();
    const b = Hash.sha256('b');
    const c = Hash.sha256('c');

    hash.add('foo', 'a').add('foo', 'b').add('bar', 'c');
    expect(hash.length).to.eql(2);
    expect(hash.parts).to.eql({ foo: `${b}:size=1`, bar: `${c}:size=1` });

    hash.remove('404').remove('foo');
    expect(hash.length).to.eql(1);
    expect(hash.parts).to.eql({ bar: `${c}:size=1` });
  });

  it('parts → returns a fresh snapshot per read', () => {
    const hash = CompositeHash.builder().add('foo', '123456');
    expect(hash.parts).to.not.equal(hash.parts);
  });

  it('toObject → returns digest and parts without builder methods', () => {
    const hash = CompositeHash.builder();
    const a = hash.toObject();
    expect(a.digest).to.eql('');
    expect(a.parts).to.eql({});

    hash.add('foo', 'a').add('bar', 'b');

    const b = hash.toObject();
    expect(b.digest).to.eql(hash.digest);
    expect(b.parts).to.eql(hash.parts);
    expect(a).not.to.have.property('add');
  });

  it('toString → returns the current digest', () => {
    const hash = CompositeHash.builder();
    expect(hash.toString()).to.eql('');

    hash.add('foo', 'a').add('bar', 'b');
    expect(hash.toString()).to.eql(hash.digest);
  });

  it('empty builder and direct empty map → retain distinct digest conventions', () => {
    expect(CompositeHash.builder().digest).to.eql('');
    expect(CompositeHash.digest({})).to.eql(Hash.sha256(''));
    expect(CompositeHash.builder('sha1').digest).to.eql('');
    expect(CompositeHash.digest({}, { algo: 'sha1' })).to.eql(Hash.sha1(''));
  });

  it('digest → hashes key-sorted constituent hashes as entries change', () => {
    const data = new Uint8Array([1, 2, 3]);
    const a = Hash.sha256('a');
    const b = Hash.sha256(data);
    const hash = CompositeHash.builder();
    expect(hash.digest).to.eql('');

    hash.add('foo', 'a');
    expect(hash.digest).to.eql(Hash.sha256(a));
    expect(hash.digest).to.eql(CompositeHash.digest(hash.parts));

    hash.add('bar', data);
    expect(hash.digest).to.eql(Hash.sha256([b, a].join('\n'))); // Sorted by key, not hash value.
    expect(hash.digest).to.eql(CompositeHash.digest(hash.parts));
    expect(hash.toString()).to.eql(hash.digest);

    hash.remove('foo').remove('bar');
    expect(hash.digest).to.eql('');
  });

  it('explicit sha256 → retains the default digest algorithm', () => {
    const a = Hash.sha256('a');
    const b = Hash.sha256('b');
    const hash = CompositeHash.builder({ algo: 'sha256' });
    expect(hash.digest).to.eql('');
    hash.add('foo', 'a').add('bar', 'b');
    expect(hash.digest).to.eql(Hash.sha256([b, a].join('\n')));
  });

  it('sha1 shorthand → uses SHA-1 for parts and aggregate', () => {
    const a = Hash.sha1('a');
    const b = Hash.sha1('b');
    const hash = CompositeHash.builder('sha1');
    expect(hash.digest).to.eql('');
    hash.add('foo', 'a').add('bar', 'b');
    expect(hash.digest).to.eql(Hash.sha1([b, a].join('\n')));
  });

  it('text and its selected UTF-8 bytes → equal sized parts', () => {
    const bytes = new Uint8Array([9, 0xc3, 0xa9, 0xe2, 0x9c, 0x93, 9]).subarray(1, 6);
    const hash = CompositeHash.builder([{ key: '__proto__', value: 'é✓' }]).add('view', bytes);
    const expected =
      'sha256-1e77cb71920ad52885fab06465a5fcf2e5f98c0382aab36202689431b93b9fb3:size=5';
    expect(Object.getOwnPropertyDescriptor(hash.parts, '__proto__')?.value).to.eql(expected);
    expect(hash.parts.view).to.eql(expected);
  });

  it('custom hash function → receives selected bytes for parts and the LF-joined digest', () => {
    const seen: Uint8Array[] = [];
    const hash = CompositeHash.builder((value) => {
      seen.push(value);
      return 'sha256-0000';
    });
    expect(hash.digest).to.eql('');
    hash.add('z', 'é').add('a', new Uint8Array([9, 97, 9]).subarray(1, 2));
    expect(hash.parts).to.eql({ z: 'sha256-0000:size=2', a: 'sha256-0000:size=1' });
    expect(hash.digest).to.eql('sha256-0000');
    const expected = [
      new Uint8Array([0xc3, 0xa9]),
      new Uint8Array([97]),
      new TextEncoder().encode('sha256-0000\nsha256-0000'),
    ];
    expect(seen).to.eql(expected);
    expect(seen.map((value) => new Uint8Array(value.buffer))).to.eql(expected);
  });

  it('invalid callback tokens → refuse inserts, replacements and initial entries', () => {
    let token = 'sha256-0000';
    const algo = () => token;
    const hash = CompositeHash.builder(algo).add('keep', 'before');
    const before = hash.toObject();
    for (const invalid of ['apple', '', 'sha256-0000:size=3']) {
      token = invalid;
      expect(() => hash.add('keep', 'after')).to.throw(TypeError, 'keep');
      expect(() => hash.add('new', 'after')).to.throw(TypeError, 'new');
      expect(() => CompositeHash.builder({ algo, initial: [{ key: 'initial', value: '' }] }))
        .to.throw(TypeError, 'initial');
      expect(hash.toObject()).to.eql(before);
    }
  });

  it('invalid input → fails before calling a custom hash', () => {
    let calls = 0;
    const algo = () => {
      calls += 1;
      return 'sha256-0000';
    };
    const hash = CompositeHash.builder(algo);
    // @ts-expect-error A size field cannot stand in for the selected bytes.
    expect(() => hash.add('bad', { bytes: 3 })).to.throw(TypeError);
    // @ts-expect-error Initial entries require the same input type.
    expect(() => CompositeHash.builder({ algo, initial: [{ key: 'bad', value: undefined }] }))
      .to.throw(TypeError);
    expect([calls, hash.length, hash.digest]).to.eql([0, 0, '']);
  });

  it('digest → folds admitted tokens in key order and refuses a malformed part', async () => {
    const parts = { z: 'sha256-0000:size=3', a: 'sha1-aBc' };
    const preimage = new TextEncoder().encode('sha1-aBc\nsha256-0000');
    const expected = new Uint8Array(await crypto.subtle.digest('SHA-256', preimage)).toHex();
    expect(CompositeHash.digest(parts)).to.eql(`sha256-${expected}`);
    const invalid = { ...parts, z: 'sha256-XYZ:size=3' };
    expect(() => CompositeHash.digest(invalid)).to.throw(TypeError, 'z');
  });
});
