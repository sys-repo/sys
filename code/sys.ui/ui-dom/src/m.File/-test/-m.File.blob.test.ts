import { describe, expect, it } from '../../-test.ts';
import { D } from '../common.ts';
import { File } from '../mod.ts';

describe('File: Blob and byte conversions', () => {
  describe('toBlob', () => {
    it('with mimetype', () => {
      const data = new Uint8Array([1, 2, 3]);
      const blob = File.toBlob(data, 'text/plain');
      expect(blob.type).to.eql('text/plain');
      expect(blob.size).to.eql(3);
    });

    it('without mimetype (default: "application/octet-stream")', () => {
      const data = new Uint8Array([1, 2, 3]);
      const blob = File.toBlob(data);
      expect(blob.type).to.eql(File.DEFAULTS.mimetype);
      expect(blob.size).to.eql(3);
    });

    it('respects byteOffset/byteLength (no leaked bytes)', async () => {
      const backing = new Uint8Array([0, 1, 2, 3, 4, 5]).buffer;
      const view = new Uint8Array(backing, 2, 3);
      const blob = File.toBlob(view, 'application/octet-stream');

      expect(blob.type).to.eql('application/octet-stream');
      expect(blob.size).to.eql(3);

      const bytes = new Uint8Array(await blob.arrayBuffer());
      expect(Array.from(bytes)).to.eql([2, 3, 4]);
    });

    it('handles SharedArrayBuffer by copying into a safe ArrayBuffer', async () => {
      if (typeof SharedArrayBuffer === 'undefined') return;
      const sab = new SharedArrayBuffer(4);
      const data = new Uint8Array(sab);
      data.set([9, 8, 7, 6]);

      const blob = File.toBlob(data, 'application/octet-stream');
      expect(blob.type).to.eql('application/octet-stream');
      expect(blob.size).to.eql(4);

      const bytes = new Uint8Array(await blob.arrayBuffer());
      expect(Array.from(bytes)).to.eql([9, 8, 7, 6]);
    });

    it('empty input → empty Blob', async () => {
      const blob = File.toBlob(new Uint8Array());
      expect(blob.type).to.eql(File.DEFAULTS.mimetype);
      expect(blob.size).to.eql(0);

      const bytes = new Uint8Array(await blob.arrayBuffer());
      expect(Array.from(bytes)).to.eql([]);
    });
  });

  describe('toUint8Array', () => {
    it('from blob (round-trip)', async () => {
      const src = new Uint8Array([1, 2, 3]);
      const blob = File.toBlob(src);
      const res = await File.toUint8Array(blob);
      expect(res).to.eql(src);
    });

    it('empty blob → empty Uint8Array', async () => {
      const blob = new Blob([]);
      const res = await File.toUint8Array(blob);
      expect(res).to.eql(new Uint8Array());
    });
  });

  describe('fromBlob', () => {
    it('round-trips bytes with provided name and defaults', async () => {
      const src = new Uint8Array([1, 2, 3]);
      const blob = File.toBlob(src);

      const bin = await File.fromBlob(blob, { name: 'a.bin', defaultModifiedAt: 123 });

      expect(bin.name).to.eql('a.bin');
      expect(bin.type).to.eql('application/octet-stream');
      expect(bin.type).to.eql(D.mimetype);
      expect(bin.modifiedAt).to.eql(123);
      expect(Array.from(bin.bytes)).to.eql([1, 2, 3]);
      expect(bin.hash).to.eql(undefined);
    });

    it('preserves blob.type when set', async () => {
      const src = new Uint8Array([9, 8, 7]);
      const blob = File.toBlob(src, 'text/plain');

      const bin = await File.fromBlob(blob, { name: 't.txt', defaultModifiedAt: 1 });

      expect(bin.type).to.eql('text/plain');
      expect(bin.name).to.eql('t.txt');
      expect(bin.modifiedAt).to.eql(1);
      expect(Array.from(bin.bytes)).to.eql([9, 8, 7]);
    });

    it('computes hash when injected', async () => {
      const src = new Uint8Array([4, 5, 6]);
      const blob = File.toBlob(src, 'application/octet-stream');
      const computeHash = (bytes: Uint8Array) => Array.from(bytes).join(',');

      const bin = await File.fromBlob(blob, {
        name: 'h.bin',
        defaultModifiedAt: 42,
        computeHash,
      });

      expect(bin.hash).to.eql('4,5,6');
      expect(Array.from(bin.bytes)).to.eql([4, 5, 6]);
    });

    it('empty blob → empty bytes, defaults applied', async () => {
      const blob = new Blob([]);

      const bin = await File.fromBlob(blob, {
        name: 'empty.bin',
        defaultType: 'application/octet-stream',
        defaultModifiedAt: 7,
      });

      expect(bin.name).to.eql('empty.bin');
      expect(bin.type).to.eql('application/octet-stream');
      expect(bin.modifiedAt).to.eql(7);
      expect(Array.from(bin.bytes)).to.eql([]);
      expect(bin.hash).to.eql(undefined);
    });
  });
});
