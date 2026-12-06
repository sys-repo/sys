import type { TestingDir } from '@sys/testing/t';
import { Arr, describe, expect, expectTypeOf, Fs, it, slug, type t, Testing } from '../-test.ts';
import { File } from './mod.ts';

describe('Tmpl.File', () => {
  it('updateJson → reported text is the file, including its final LF', async () => {
    const dir = await Testing.dir('Tmpl.File.updateJson');
    const path = dir.join('test.json');
    const before = '{\n  "n": 1\n}';
    await Fs.write(path, before);
    const result = await File.updateJson(path);
    expect(result.changed).to.eql(true);
    expect(result.before).to.eql(before);
    expect(result.after).to.eql(`${before}\n`);
    expect((await Fs.readText(path)).data).to.eql(result.after);
    expect((await File.updateJson(path)).changed).to.eql(false);
  });

  it('updateJson → reported JSONC input matches the modifier snapshot and reopened output', async () => {
    const dir = await Testing.dir('Tmpl.File.updateJson.jsonc');
    const path = dir.join('test.jsonc');
    const before = '{\n  // source comment\n  "n": 1,\n}';
    await Fs.write(path, before, { throw: true });
    const result = await File.updateJson<{ n: number }>(path, (doc) => {
      expect(doc).to.eql({ n: 1 });
      doc.n++;
    });
    type Snapshots = { readonly before: { n: number }; readonly after: { n: number } };
    expectTypeOf(result.data).toEqualTypeOf<Snapshots | undefined>();
    if (result.error) throw result.error;
    expectTypeOf(result.data).toEqualTypeOf<Snapshots>();

    expect(result.before).to.eql(before);
    expect(result.data).to.eql({ before: { n: 1 }, after: { n: 2 } });
    expect(result.after).to.eql('{\n  "n": 2\n}\n');
    expect((await Fs.readText(path)).data).to.eql(result.after);
  });

  it('updateJson → missing file returns an error without snapshots', async () => {
    const dir = await Testing.dir('Tmpl.File.updateJson.missing');
    const path = dir.join(`missing-${slug()}.json`);
    const result = await File.updateJson(path);

    expect(result.error?.message).to.include('The given file path does not exist');
    expect(result.changed).to.eql(false);
    expect(result).to.not.have.own.property('data');
  });

  it('updateJson → empty or malformed input omits snapshots without invoking the modifier or writing', async () => {
    const dir = await Testing.dir('Tmpl.File.updateJson.invalid');
    const path = dir.join('test.json');
    for (const before of [' \n', '{\n  "n": 1,\n}']) {
      await Fs.write(path, before, { throw: true });
      const result = await File.updateJson(path, () => {
        throw new Error('Unexpected modifier call.');
      });
      expect(result.error).to.exist;
      expect(result.changed).to.eql(false);
      expect(result.before).to.eql(before);
      expect(result).to.not.have.own.property('data');
      expect((await Fs.readText(path)).data).to.eql(before);
    }
  });

  it('updateJson → a valid empty object yields both snapshots', async () => {
    const dir = await Testing.dir('Tmpl.File.updateJson.empty-object');
    const path = dir.join('test.json');
    await Fs.write(path, '{}\n', { throw: true });
    const result = await File.updateJson(path);

    expect(result.error).to.be.undefined;
    expect(result.changed).to.eql(false);
    expect(result.data).to.eql({ before: {}, after: {} });
  });

  it('updateJson → a failed write retains both snapshots and the attempted text', async () => {
    const dir = await Testing.dir('Tmpl.File.updateJson.failed-write');
    const path = dir.join('test.json');
    const moved = dir.join('original.json');
    const before = '{"n":1}';
    await Fs.write(path, before, { throw: true });

    const result = await File.updateJson<{ n: number }>(path, async (doc) => {
      doc.n++;
      // Replace the file with a directory after parsing, so writing fails regardless of mode bits.
      await Fs.rename(path, moved);
      await Fs.ensureDir(path);
    });

    expect(result.error?.message).to.include('Failed while writing file');
    expect(result.changed).to.eql(false);
    expect(result.before).to.eql(before);
    expect(result.after).to.eql('{\n  "n": 2\n}\n');
    expect(result.data).to.eql({ before: { n: 1 }, after: { n: 2 } });
    expect((await Fs.readText(moved)).data).to.eql(before);
  });

  describe('File.update', () => {
    /**
     * Helpers:
     */
    const getDir = () => Testing.dir('Tmpl.File.update');
    const getFile = async (options: { dir?: TestingDir } = {}) => {
      const dir = options.dir ?? (await getDir());
      const path = dir.join(`file-${slug()}.txt`);
      const text = `
        line-1
        line-2
        line-3
      `
        .split('\n')
        .map((line) => line.trim())
        .join('\n')
        .slice(1);
      await Fs.write(path, text);
      return {
        dir,
        path,
        text,
        async expectFileMatches(res: t.TmplFileUpdateResponse) {
          const text = (await Fs.readText(path)).data;
          expect(text).to.eql(res.after);
        },
      } as const;
    };

    describe('path(s)', () => {
      it('single path', async () => {
        const file = await getFile();
        const fired: string[] = [];
        await File.update(file.path, (e) => fired.push(e.file.path));
        expect(fired.every((p) => p === file.path)).to.be.true;
      });

      it('multiple paths', async () => {
        const dir = await getDir();
        const file1 = await getFile({ dir });
        const file2 = await getFile({ dir });
        expect(file1.path).to.not.eql(file2.path);
        expect(Fs.dirname(file1.path)).to.eql(Fs.dirname(file2.path));

        const second = 'second file\n';
        await Fs.write(file2.path, second, { throw: true });
        const paths = [file1.path, file2.path];
        const fired: string[] = [];
        const results = await File.update(paths, (e) => fired.push(e.file.path));
        expect(Arr.uniq(fired)).to.have.members(paths);
        expect(results.map((result) => result.before)).to.eql([file1.text, second]);
      });
    });

    describe('File.modify()', () => {
      it('no change', async () => {
        const file = await getFile();
        const a = await File.update(file.path); // NB: no modifier param.
        const b = await File.update(file.path, () => null);

        expect(a.changed).to.eql(false);
        expect(b.changed).to.eql(false);

        expect(a.changes).to.eql([]);
        expect(b.changes).to.eql([]);

        expect(a.before).to.eql(file.text);
        expect(b.before).to.eql(file.text);
        expect(a.after).to.eql(file.text);
        expect(b.after).to.eql(file.text);
      });

      it('normalizes CRLF and adds a final LF without reporting line edits', async () => {
        const file = await getFile();
        await Fs.write(file.path, 'one\r\ntwo', { throw: true });

        const result = await File.update(file.path);
        expect(result.changed).to.eql(true);
        expect(result.changes).to.eql([]);
        expect(result.after).to.eql('one\ntwo\n');
        await file.expectFileMatches(result);

        const again = await File.update(file.path);
        expect(again.error).to.be.undefined;
        expect(again.changed).to.eql(false);
      });

      it('no change: modify called with same value', async () => {
        const file = await getFile();
        const res = await File.update(file.path, (line) => line.modify(line.text));
        expect(res.changed).to.eql(false);
        expect(res.changes).to.eql([]);
      });

      it('reports replacing a line with empty text as a modify at the original index', async () => {
        const file = await getFile();
        const result = await File.update(file.path, (line) => {
          if (line.index === 1) line.modify('');
        });

        expect(result.changes).to.eql([{
          line: { index: 1 },
          before: 'line-2',
          after: '',
          op: 'modify',
        }]);
        expect(result.after).to.eql('line-1\n\nline-3\n');
        await file.expectFileMatches(result);
      });

      it('changes lines: sync', async () => {
        const file = await getFile();
        const res = await File.update(file.path, (line) => {
          if (line.text.includes('-2')) line.modify(`${line.text} (🌳)`);
        });

        const lines = res.after.split('\n');
        expect(lines).to.eql(['line-1', 'line-2 (🌳)', 'line-3', '']);
        expect(res.changes.map((m) => m.op)).to.eql(['modify']);
        expect((await Fs.readText(file.path)).data).to.eql(res.after); // NB: changes written to fs.
      });
    });

    describe('File.insert()', () => {
      it('inserts before a middle line (single insert)', async () => {
        const file = await getFile();
        const res = await File.update(file.path, (line) => {
          if (line.text === 'line-2') line.insert('inserted');
        });

        expect(res.after.split('\n')).to.eql(['line-1', 'inserted', 'line-2', 'line-3', '']);
        expect(res.changes.map((m) => m.op)).to.eql(['insert']);
        await file.expectFileMatches(res);
      });

      it('insert before first line', async () => {
        const file = await getFile();
        const res = await File.update(file.path, (line) => {
          if (line.is.first) line.insert('head');
        });

        await file.expectFileMatches(res);

        const lines = res.after.split('\n');
        expect(lines).to.eql(['head', 'line-1', 'line-2', 'line-3', '']);
        expect(res.changes.length).to.eql(1);
        expect(res.changes[0].line.index).to.eql(0);
      });

      it('insert then modify newly-inserted line (no infinite loop)', async () => {
        const file = await getFile();
        const res = await File.update(file.path, (line) => {
          if (line.text === 'line-1') line.insert('head');
          if (line.text === 'line-1') line.modify('my-mod');
        });
        const lines = res.after.split('\n');
        expect(lines).to.eql(['head', 'my-mod', 'line-2', 'line-3', '']);
        expect(res.changes.map((m) => m.op)).to.eql(['insert', 'modify']);
        await file.expectFileMatches(res);
      });

      it('insert two lines', async () => {
        const file = await getFile();
        const res = await File.update(file.path, (line) => {
          if (line.text === 'line-1') line.insert('pre-1');
          if (line.text === 'line-1') line.insert('pre-2');
          if (line.text === 'line-3') line.insert('mid-1');
          if (line.text === 'line-3') line.insert('mid-2');
        });

        expect(res.after.split('\n')).to.eql([
          'pre-1',
          'pre-2',
          'line-1',
          'line-2',
          'mid-1',
          'mid-2',
          'line-3',
          '',
        ]);
        expect(res.changes.map((m) => m.op)).to.eql(Array(4).fill('insert'));
        await file.expectFileMatches(res);
      });

      it('exposes the immutable original `lines` array during functional updates', async () => {
        const file = await getFile();
        const lines: (readonly string[])[] = [];
        await File.update(file.path, (line) => {
          if (line.text === 'line-1') {
            lines.push(line.file.lines);
            lines.push(line.file.lines);
          }
          if (line.text === 'line-2') {
            lines.push(line.file.lines);
            line.insert('modified!');
            lines.push(line.file.lines);
          }
        });
        expect(lines[0]).to.equal(lines[1]);
        expect(lines[2]).to.equal(lines[3]);
        expect(lines[0]).to.eql(['line-1', 'line-2', 'line-3']);
      });

      it('insert after does not revisit inserted lines in the same pass', async () => {
        const file = await getFile();
        const res = await File.update(file.path, (line) => {
          if (line.text === 'line-1') line.insert('foo', 'after');
          if (line.text === 'foo') line.insert('bar');
        });

        const lines = res.after.split('\n');
        expect(lines).to.eql(['line-1', 'foo', 'line-2', 'line-3', '']);
        expect(res.changes.map((m) => m.op)).to.eql(['insert']);
        await file.expectFileMatches(res);
      });
    });

    describe('File.delete()', () => {
      it('deletes a line', async () => {
        const file = await getFile();
        const res = await File.update(file.path, (line) => {
          if (line.text === 'line-1') line.delete();
          if (line.text === 'line-2') line.modify('foo-2'); // NB: ensure other operations continue working.
        });
        const lines = res.after.split('\n');
        expect(lines).to.eql(['foo-2', 'line-3', '']);
        expect(res.changes.map((m) => m.op)).to.eql(['delete', 'modify']);
        await file.expectFileMatches(res);
      });

      it('deletes all lines', async () => {
        const file = await getFile();
        const res = await File.update(file.path, (line) => {
          line.delete();
        });
        expect(res.after).to.eql('\n');
        expect(res.changes.map((m) => m.op)).to.eql(Array(3).fill('delete'));
        await file.expectFileMatches(res);
      });
    });

    describe('errors', () => {
      it('does not apply a queued edit when a later edit contains a newline', async () => {
        const file = await getFile();
        const result = await File.update(file.path, (line) => {
          if (line.index === 0) {
            line.insert('valid');
            line.modify('not\na single line');
          }
        });

        expect(result.error?.message).to.include('must not contain CR or LF');
        expect(result.changed).to.eql(false);
        expect(result.changes).to.eql([]);
        expect(result.after).to.eql(file.text);
        await file.expectFileMatches(result);
      });

      it('error: file does not exist', async () => {
        const path = '/foo/404';
        const res = await File.update(path);
        expect(res.changed).to.eql(false);
        expect(res.changes).to.eql([]);
        expect(res.error?.message).to.include('The given file path does not exist');
        expect(res.error?.message).to.include(path);
      });

      it('error: path not a file', async () => {
        const dir = import.meta.dirname ?? '';
        const res = await File.update(dir);
        expect(res.changed).to.eql(false);
        expect(res.changes).to.eql([]);
        expect(res.error?.message).to.include('The given path is not a file');
        expect(res.error?.message).to.include(dir);
      });
    });
  });
});
