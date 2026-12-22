import { describe, expect, it } from '../../-test.ts';
import { File } from '../mod.ts';

describe('File: DOM File conversions', () => {
  const DomFile = (globalThis as unknown as { File?: typeof globalThis.File }).File;
  if (!DomFile) return;

  describe('toUint8Array', () => {
    it('from DOM File (if supported)', async () => {
      const type = 'application/octet-stream';
      const file = new DomFile([new Uint8Array([9, 8, 7])], 'a.bin', { type });
      const res = await File.toUint8Array(file);
      expect(Array.from(res)).to.eql([9, 8, 7]);
    });
  });

  describe('toFile', () => {
    it('wraps bytes into a File with metadata', async () => {
      const src = new Uint8Array([1, 2, 3]);
      const file = File.toFile({
        bytes: src,
        name: 'a.bin',
        type: 'application/octet-stream',
        modifiedAt: 1234567890,
      });

      expect(file.name).to.eql('a.bin');
      expect(file.type).to.eql('application/octet-stream');
      expect(file.lastModified).to.eql(1234567890);

      const round = new Uint8Array(await file.arrayBuffer());
      expect(round).to.eql(src);
    });
  });

  describe('fromFile', () => {
    it('preserves name, type, lastModified, and bytes', async () => {
      const src = new Uint8Array([1, 2, 3, 4]);
      const lastModified = 1234567890;

      const file = new DomFile([File.toBlob(src, 'text/plain')], 'a.txt', {
        lastModified,
        type: 'text/plain',
      });

      const bin = await File.fromFile(file);

      expect(bin.name).to.eql('a.txt');
      expect(bin.type).to.eql('text/plain');
      expect(bin.modifiedAt).to.eql(lastModified);
      expect(Array.from(bin.bytes)).to.eql([1, 2, 3, 4]);
      expect(bin.hash).to.eql(undefined);
    });

    it('supports injected hash computation', async () => {
      const src = new Uint8Array([9, 8, 7]);
      const file = new DomFile([File.toBlob(src, 'application/octet-stream')], 'b.bin', {
        lastModified: 42,
      });
      const computeHash = (bytes: Uint8Array) => Array.from(bytes).join('-');

      const bin = await File.fromFile(file, { computeHash });
      expect(bin.hash).to.eql('9-8-7');
      expect(Array.from(bin.bytes)).to.eql([9, 8, 7]);
    });

    it('handles empty files', async () => {
      const file = new DomFile(
        [File.toBlob(new Uint8Array(), 'application/octet-stream')],
        'empty.bin',
        { lastModified: 1 },
      );

      const bin = await File.fromFile(file);
      expect(bin.name).to.eql('empty.bin');
      expect(bin.type).to.eql('application/octet-stream');
      expect(bin.modifiedAt).to.eql(1);
      expect(Array.from(bin.bytes)).to.eql([]);
    });
  });
});
