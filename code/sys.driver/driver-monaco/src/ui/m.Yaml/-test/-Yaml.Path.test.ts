import { describe, expect, it, MonacoFake, Rx, Schedule, Str, type t } from '../../../-test.ts';
import { Bus } from '../common.ts';
import { EditorYaml } from '../mod.ts';

const { observe } = EditorYaml.Path;

describe('Monaco.Yaml.Path', () => {
  describe('lifecycle', () => {
    it('disposing an observer completes its stream', () => {
      using observer = observe({ editor: MonacoFake.editor('') });
      let completed = false;
      observer.$.subscribe({ complete: () => (completed = true) });

      expect(observer.disposed).to.equal(false);
      expect(completed).to.equal(false);
      observer.dispose();
      expect(observer.disposed).to.equal(true);
      expect(completed).to.equal(true);
    });

    it('disposing the supplied lifetime retires the observer', () => {
      using life = Rx.lifecycle();
      using observer = observe({ editor: MonacoFake.editor('') }, life.dispose$);
      expect(observer.disposed).to.equal(false);
      life.dispose();
      expect(observer.disposed).to.equal(true);
    });
  });

  describe('caret movement', () => {
    it('publishes the caret path and resolves against edits to the model', async () => {
      const yaml = Str.dedent(`
        foo: 👋
        bar:
          msg: hello
          count: 123
      `);
      const { model, editor } = yamlEditor(yaml);
      using observer = observe({ editor });
      const events = record(observer.$, observer.dispose$);

      editor.setPosition({ lineNumber: 1, column: 6 }); // Start of the emoji.
      expect(observer.current.path).to.eql(['foo']);

      // The position stays in the indentation; the offset resolves to the key.
      const position = { lineNumber: 3, column: 1 };
      editor.setPosition(position);
      expect(observer.current.path).to.eql(['bar', 'msg']);
      await Schedule.macro();
      expect(events.at(-1)).to.deep.include({
        path: ['bar', 'msg'],
        position,
        offset: yaml.indexOf('msg:'),
      });

      editor.setPosition({ lineNumber: 4, column: 3 });
      expect(observer.current.path).to.eql(['bar', 'count']);

      model.setValue(`${yaml}\nbaz: 42`);
      editor.setPosition({ lineNumber: 5, column: 3 });
      expect(observer.current.path).to.eql(['baz']);
    });

    it('clears the YAML cursor when the model changes language', async () => {
      const { model, editor } = yamlEditor('foo: 👋');
      using observer = observe({ editor });
      const events = record(observer.$, observer.dispose$);

      editor.setPosition({ lineNumber: 1, column: 6 });
      await Schedule.macro();
      expect(observer.current.path).to.eql(['foo']);
      expect(events).to.have.length(2); // Initial snapshot and caret move.

      model.__setLanguageId('typescript');
      expect(observer.current.path).to.eql([]);
      await Schedule.macro();
      expect(events).to.have.length(3);
      const cleared = events.at(-1);
      expect(cleared?.path).to.eql([]);
      expect(cleared?.position).to.be.undefined;
      expect(cleared?.offset).to.be.undefined;
    });

    it('delivers fresh paths only to live observers, including after reopening', async () => {
      const { editor } = yamlEditor(Str.dedent(`
        title: A
        body: B
        footer: C
      `));
      using testLife = Rx.lifecycle();
      const watch = () => watchMoves(editor, testLife.dispose$);
      const first = watch();
      const survivor = watch();
      await moveToLine(editor, 2);
      first.observer.dispose();
      await moveToLine(editor, 3);
      survivor.observer.dispose();
      const reopened = watch();
      await moveToLine(editor, 1);

      expect(first.paths).to.eql([['body']]);
      expect(survivor.paths).to.eql([['body'], ['footer']]);
      expect(reopened.paths).to.eql([['title']]);
    });

    it('selects root keys after a leading blank line', () => {
      // The leading newline is part of this case.
      const { editor } = yamlEditor('\nfoo: 123\nbar:\n  baz: 456');
      using observer = observe({ editor });
      editor.setPosition({ lineNumber: 2, column: 1 });
      expect(observer.current.path).to.eql(['foo']);
      editor.setPosition({ lineNumber: 3, column: 1 });
      expect(observer.current.path).to.eql(['bar']);
    });

    it('selects a root key before descending to its first child', () => {
      const { editor } = yamlEditor(Str.dedent(`
        .foo:
          dev: true

        video:
          src: https://example.com/video.mp4
      `));
      using observer = observe({ editor });
      editor.setPosition({ lineNumber: 4, column: 1 });
      expect(observer.current.path).to.eql(['video']);
      editor.setPosition({ lineNumber: 5, column: 3 });
      expect(observer.current.path).to.eql(['video', 'src']);
    });
  });

  describe('cursor ping', () => {
    it('answers once while observed, stops at last release, and resumes on reopen', async () => {
      const { editor } = yamlEditor('foo: bar');
      const bus$ = Bus.make();
      using life = Rx.lifecycle();
      const open = () => observe({ editor, bus$ }, life.dispose$);
      const first = open();
      const second = open();

      expect((await pingCursor(bus$)).replies).to.have.length(1);
      first.dispose();
      expect((await pingCursor(bus$)).replies).to.have.length(1);
      second.dispose();
      expect((await pingCursor(bus$)).replies).to.be.empty;
      open();
      expect((await pingCursor(bus$)).replies).to.have.length(1);
    });

    it('publishes the current cursor and acknowledges the requested state', async () => {
      const { editor } = yamlEditor('foo: bar');
      const bus$ = Bus.make();
      using life = Rx.lifecycle();
      observe({ editor, bus$ }, life.dispose$);

      const { cursor, replies } = await pingCursor(bus$);
      expect(cursor?.editorId).to.equal(editor.getId());
      expect(cursor?.path).to.eql(['foo']);
      expect(replies[0]?.states).to.eql(['cursor']);
      expect(replies[0]?.at).to.be.a('number');
    });
  });
});

function yamlEditor(text: string) {
  const model = MonacoFake.model(text, { language: 'yaml' });
  return { model, editor: MonacoFake.editor(model) };
}

function record<T>(source$: t.Observable<T>, until: t.DisposeObservable) {
  const events: T[] = [];
  source$.pipe(Rx.takeUntil(until)).subscribe((event) => events.push(event));
  return events;
}

function watchMoves(editor: t.Monaco.Editor, testEnd: t.DisposeObservable) {
  const observer = observe({ editor }, testEnd);
  // Keep recording through observer.dispose(): silence must come from the observer, not the test.
  const paths = record(observer.$.pipe(Rx.map((e) => e.path)), testEnd);
  paths.length = 0; // Discard the snapshot at subscription; only subsequent moves count.
  return { observer, paths };
}

async function moveToLine(editor: t.Monaco.Editor, lineNumber: number) {
  editor.setPosition({ lineNumber, column: 1 });
  await Schedule.macro();
}

async function pingCursor(bus$: t.EditorBus.Subject) {
  using life = Rx.lifecycle();
  const events = record(bus$, life.dispose$);
  const { nonce } = Bus.ping(bus$, ['cursor']);
  await Schedule.macro();
  const cursor = events.find((e) => e.kind === 'editor:yaml:cursor');
  const replies = events.filter((e) => e.kind === 'editor:pong').filter((e) => e.nonce === nonce);
  return { cursor, replies };
}
