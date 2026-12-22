import { describe, expect, it, Str } from '../../-test.ts';
import { File, FileSize } from '../mod.ts';

describe('File', () => {
  it('API', async () => {
    const m = await import('@sys/ui-dom/file');
    expect(m.File).to.equal(File);
    expect(m.FileSize).to.equal(FileSize);
  });

  it('File.Size', () => {
    expect(File.Size).to.equal(FileSize);
    expect(File.Size.toString).to.equal(Str.bytes);
  });
});
