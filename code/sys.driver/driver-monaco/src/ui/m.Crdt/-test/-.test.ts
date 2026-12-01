import {
  afterAll,
  beforeAll,
  describe,
  expect,
  it,
  MonacoFake,
  Rx,
  Schedule,
  type t,
} from '../../../-test.ts';
import { disposeTestRepo } from '../../../-test/u.repo.ts';
import { Crdt } from '../common.ts';
import { EditorCrdt } from '../mod.ts';
import { __test as RegisterTest } from '../u.Link.register.ts';

describe('Monaco/Crdt', () => {
  it('API', async () => {
    const m = await import('@sys/driver-monaco');
    expect(m.Monaco.Crdt).to.equal(EditorCrdt);
  });

  // Crdt.

  describe('Crdt.Link', () => {
    describe('Link.register', () => {
      const ready = (
        model: t.MonacoFake.Model.Shape,
        monaco: t.MonacoFake.Global.Shape = MonacoFake.monaco(),
        until?: t.UntilInput,
      ): t.MonacoEditorReady => {
        const life = Rx.lifecycle(until);
        return {
          editor: MonacoFake.editor(model),
          monaco: MonacoFake.asMonaco(monaco),
          dispose$: life.dispose$,
        };
      };
      it('emits click event with correct payload (id + path)', async () => {
        const monaco = MonacoFake.monaco();
        const src = 'foo crdt:abc/one/two bar';
        const model = MonacoFake.model(src, { uri: 'inmemory://m/alpha' });

        let ev: t.EditorCrdt.Link.Click | undefined;
        const life = await EditorCrdt.Link.register(ready(model, monaco), {
          language: 'yaml',
          onLinkClick: (e) => (ev = e),
        });

        // Drive provider → retrieve generated links:
        const list = monaco.languages._provideLinks('yaml', model)!;
        expect(list.links.length).to.be.greaterThan(0);

        // Simulate the opener firing on that URL:
        const produced = list.links[0]!;
        const uri = produced.url as t.Monaco.Uri;
        monaco.editor._open(uri);

        // Assertions:
        expect(ev).to.exist;
        expect(ev!.raw).to.equal('crdt:abc/one/two');
        expect(ev!.is.create).to.equal(false);
        expect(ev!.path).to.eql(['one', 'two']);

        // Model + bounds:
        expect(ev!.model.uri.toString()).to.eql('inmemory://m/alpha');
        expect(ev!.bounds.model.uri.toString()).to.equal('inmemory://m/alpha');

        // Sanity on bounds positions (line 1; columns map to token):
        const { start, end, startOffset, endOffset } = ev!.bounds;
        expect(start.lineNumber).to.equal(1);
        expect(end.lineNumber).to.equal(1);
        expect(startOffset).to.be.lessThan(endOffset);

        life.dispose();
      });

      it('handles crdt:create (is.create=true) with empty path', async () => {
        const monaco = MonacoFake.monaco();
        const model = MonacoFake.model('x crdt:create y', { uri: 'inmemory://m/create' });

        let ev: t.EditorCrdt.Link.Click | undefined;
        const life = await EditorCrdt.Link.register(ready(model, monaco), (e) => (ev = e)); // handler shorthand

        const list = monaco.languages._provideLinks('yaml', model)!;
        const uri = list.links[0]!.url as t.Monaco.Uri;
        monaco.editor._open(uri);

        expect(ev).to.exist;
        expect(ev!.raw).to.equal('crdt:create');
        expect(ev!.is.create).to.equal(true);
        expect(ev!.path).to.eql([]);
        expect(ev!.bounds.model.uri.toString()).to.equal('inmemory://m/create');

        life.dispose();
      });

      it('declines a create URI without an originating model', async () => {
        const monaco = MonacoFake.monaco();
        const model = MonacoFake.model('crdt:create');
        using _life = await EditorCrdt.Link.register(ready(model, monaco), () => {
          throw new Error('An unowned create link reached the click handler');
        });

        const uri = monaco.Uri.from({ scheme: 'crdt', path: 'create' });
        expect(await monaco.editor._open(uri)).to.equal(false);
      });

      it('scopes provider to the given language id', async () => {
        const monaco = MonacoFake.monaco();
        const model = MonacoFake.model('crdt:abc/x');

        // Register under 'json' not 'yaml':
        const life = await EditorCrdt.Link.register(ready(model, monaco), {
          language: 'json',
          onLinkClick: () => {},
        });

        // No provider under 'yaml':
        const yamlList = monaco.languages._provideLinks('yaml', model);
        expect(yamlList).to.be.undefined;

        // Provider under 'json'
        const jsonList = monaco.languages._provideLinks('json', model);
        expect(jsonList?.links.length).to.equal(1);

        life.dispose();
      });

      it('lifecycle: disposing removes opener and provider', async () => {
        const monaco = MonacoFake.monaco();
        const model = MonacoFake.model('crdt:abc/x', { uri: 'inmemory://m/life' });

        const life = await EditorCrdt.Link.register(ready(model, monaco), {
          onLinkClick: () => {},
        });

        // Links exist pre-dispose
        const list = monaco.languages._provideLinks('yaml', model);
        expect(list?.links.length).to.equal(1);

        // Dispose
        life.dispose();

        // Provider removed
        const post = monaco.languages._provideLinks('yaml', model);
        expect(post).to.be.undefined;

        // Opener removed (calling _open should throw)
        const uri = monaco.Uri.from({ scheme: 'crdt', path: 'abc/x' });
        expect(() => monaco.editor._open(uri)).to.throw(/No link opener registered/);
      });

      it('encodes and decodes bounds round-trip (positions & offsets)', async () => {
        const monaco = MonacoFake.monaco();
        const src = 'alpha\nbravo crdt:xyz/state tango\ncharlie';
        const model = MonacoFake.model(src, { uri: 'inmemory://m/round' });

        let ev: t.EditorCrdt.Link.Click | undefined;
        const life = await EditorCrdt.Link.register(ready(model, monaco), {
          onLinkClick: (e) => (ev = e),
        });

        const list = monaco.languages._provideLinks('yaml', model)!;
        const link = list.links[0]!;
        monaco.editor._open(link.url as t.Monaco.Uri);

        // Bounds match the token span and offsets map through newline accounting
        expect(ev).to.exist;
        const b = ev!.bounds;

        // start/end are on line 2
        expect(b.start.lineNumber).to.equal(2);
        expect(b.end.lineNumber).to.equal(2);

        // Offsets increase in the token
        expect(b.endOffset).to.be.greaterThan(b.startOffset);

        // The returned range equals toMonacoRange(output) shape, structurally
        expect(b.range.startLineNumber).to.equal(b.start.lineNumber);
        expect(b.range.endLineNumber).to.equal(b.end.lineNumber);

        life.dispose();
      });
    });

    describe('Link.create', () => {
      let repo!: ReturnType<typeof Crdt.repo>;
      beforeAll(() => {
        repo = Crdt.repo();
      });
      afterAll(() => disposeTestRepo(repo));

      it('creates a doc, inserts `crdt:<id>` token, moves caret, and returns { doc }', async () => {
        // Arrange.
        const ctx = MonacoFake.ctx(); // { monaco, editor, ... }
        const { editor } = ctx;

        const model = editor.getModel();
        expect(model).to.not.equal(undefined);
        model!.setValue('alpha crdt:create omega');

        const placeholder = 'crdt:create';
        const { range, startOffset } = substringBounds(model!, placeholder);

        const bounds: t.MonacoDriver.Link.Bounds = {
          model: { uri: model!.uri },
          range,
          startOffset,
        } as unknown as t.MonacoDriver.Link.Bounds;

        // Act.
        const res = await EditorCrdt.Link.create(ctx, repo, bounds);

        // Assert: result shape.
        expect(res).to.be.ok;
        expect(res!.error).to.equal(undefined);
        expect(res!.doc).to.be.ok;

        // Assert: buffer updated with the exact token (and placeholder removed).
        const token = `crdt:${res!.doc!.id}`;
        const value = model!.getValue();
        expect(value).to.not.include(placeholder);
        expect(value).to.include(token);

        // Assert: token occurs exactly once.
        const escaped = token.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');
        const occurrences = (value.match(new RegExp(escaped, 'g')) ?? []).length;
        expect(occurrences).to.eql(1);

        // Assert: caret at end of inserted token.
        const expectedPos = model!.getPositionAt(startOffset + token.length);
        const pos = editor.getPosition();
        expect(pos?.lineNumber).to.eql(expectedPos.lineNumber);
        expect(pos?.column).to.eql(expectedPos.column);
      });

      it('rejects a foreign model without allocating or editing', async () => {
        const monaco = MonacoFake.monaco();
        const origins = collidingDisplayUris(monaco);
        const origin = MonacoFake.model('aaa crdt:create end', { uri: origins.first });
        const active = MonacoFake.model('bbb crdt:create end', { uri: origins.second });
        const editor = MonacoFake.editor(active);
        const ctx = { editor, monaco: MonacoFake.asMonaco(monaco) };
        const bounds = substringBounds(origin, 'crdt:create');
        const position = editor.getPosition();

        const guardedRepo: t.CrdtRepo = {
          ...repo,
          create() {
            throw new Error('A foreign link tried to allocate a document');
          },
        };
        const res = await EditorCrdt.Link.create(ctx, guardedRepo, bounds);

        expect(res.ok).to.equal(false);
        expect(active.getValue()).to.equal('bbb crdt:create end');
        expect(editor.getPosition()).to.eql(position);
      });

      it('does not edit a replacement model that reuses the URI during creation', async () => {
        const model = MonacoFake.model('before crdt:create after', { uri: 'inmemory://m/pending' });
        const replacement = MonacoFake.model('other! crdt:create text!', { uri: model.uri });
        const editor = MonacoFake.editor(model);
        const ctx = { editor, monaco: MonacoFake.monaco({ cast: true }) };
        const bounds = substringBounds(model, 'crdt:create');

        const entered = Promise.withResolvers<void>();
        const resume = Promise.withResolvers<void>();
        const pendingRepo: t.CrdtRepo = {
          ...repo,
          async create(initial) {
            entered.resolve();
            await resume.promise;
            return repo.create(initial);
          },
        };
        const pending = EditorCrdt.Link.create(ctx, pendingRepo, bounds);
        await entered.promise;
        editor.setModel(replacement);
        const position = editor.getPosition();
        resume.resolve();

        const result = await pending;
        expect(result.ok).to.equal(false);
        expect(model.getValue()).to.equal('before crdt:create after');
        expect(replacement.getValue()).to.equal('other! crdt:create text!');
        expect(editor.getPosition()).to.eql(position);
      });
    });

    describe('Link.enable routing', () => {
      it('routes each create link once and survives the first opener retiring', () => {
        return verifyCreateRouting('first');
      });
      it('routes each create link once and survives the second opener retiring', () => {
        return verifyCreateRouting('second');
      });
    });

    describe('Link.enable', () => {
      let repo!: ReturnType<typeof Crdt.repo>;
      beforeAll(() => {
        repo = Crdt.repo();
      });
      afterAll(() => disposeTestRepo(repo));

      it('registers a listener and, on create-event, inserts token and calls onCreate', async () => {
        // Arrange.
        const ctx = MonacoFake.ctx();
        const { editor } = ctx;

        const model = editor.getModel()!;
        model.setValue('alpha crdt:create omega');

        const placeholder = 'crdt:create';
        const { range, startOffset } = substringBounds(model, placeholder);

        let onCreateCalled: t.EditorCrdt.Link.CreateResult | undefined;
        const life = await EditorCrdt.Link.enable(ctx, repo, {
          onCreate: (res) => (onCreateCalled = res),
        });

        // Sanity: test hook captured the handler.
        expect(RegisterTest.lastHandler).to.be.a('function');

        // Act: simulate a link "create" click event (full event shape).
        const ev: t.EditorCrdt.Link.Click = makeClickEvent({
          model,
          range,
          startOffset,
          create: true,
          raw: 'crdt:create',
        });

        RegisterTest.lastHandler!(ev);
        await Schedule.waitFor(() => onCreateCalled !== undefined);

        // Assert: onCreate called with { doc }.
        expect(onCreateCalled).to.be.ok;
        expect(onCreateCalled!.error).to.equal(undefined);
        expect(onCreateCalled!.doc).to.be.ok;

        // Assert: buffer updated with `crdt:<id>` and placeholder removed.
        const token = `crdt:${onCreateCalled!.doc!.id}`;
        const value = model.getValue();
        expect(value).to.not.include(placeholder);
        expect(value).to.include(token);

        // Assert: token occurs exactly once.
        const escaped = token.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');
        const occurrences = (value.match(new RegExp(escaped, 'g')) ?? []).length;
        expect(occurrences).to.eql(1);

        // Assert: caret positioned at end of token.
        const expectedPos = model.getPositionAt(startOffset + token.length);
        const pos = editor.getPosition();
        expect(pos?.lineNumber).to.eql(expectedPos.lineNumber);
        expect(pos?.column).to.eql(expectedPos.column);

        // Cleanup.
        life.dispose();
      });

      it('returns { error } via onCreate and performs no edits when bounds.model.uri != active model', async () => {
        // Arrange
        const ctx = MonacoFake.ctx();
        const { monaco, editor } = ctx;

        const modelA = editor.getModel()!;
        modelA.setValue('xxx crdt:create yyy');
        const modelB = monaco.editor.createModel('hello world', 'plaintext');

        const { range, startOffset } = substringBounds(modelA, 'crdt:create');

        let onCreateCalled: t.EditorCrdt.Link.CreateResult | undefined;
        const life = await EditorCrdt.Link.enable(ctx, repo, {
          onCreate: (res) => (onCreateCalled = res),
        });

        const before = modelA.getValue();
        const beforePos = editor.getPosition();

        // Act: simulate event that points to the *other* model
        const ev: t.EditorCrdt.Link.Click = makeClickEvent({
          model: modelB,
          range,
          startOffset,
          create: true,
          raw: 'crdt:create',
        });

        RegisterTest.lastHandler!(ev);
        await Schedule.waitFor(() => onCreateCalled !== undefined);

        // Assert: onCreate called with error, no doc.
        expect(onCreateCalled).to.be.ok;
        expect(onCreateCalled!.doc).to.equal(undefined);
        expect(onCreateCalled!.error).to.be.ok;
        expect(onCreateCalled!.error!.message).to.be.a('string').and.to.include('model');

        // Assert: no buffer change and caret unchanged.
        const after = modelA.getValue();
        expect(after).to.eql(before);
        const afterPos = editor.getPosition();
        expect(afterPos?.lineNumber).to.eql(beforePos?.lineNumber);
        expect(afterPos?.column).to.eql(beforePos?.column);

        // Cleanup.
        life.dispose();
      });

      it('ignores non-create events', async () => {
        // Arrange.
        const ctx = MonacoFake.ctx();
        const { editor } = ctx;
        const model = editor.getModel()!;
        model.setValue('hello world');

        let onCreateCalled: t.EditorCrdt.Link.CreateResult | undefined;
        const life = await EditorCrdt.Link.enable(ctx, repo, {
          onCreate: (res) => (onCreateCalled = res),
        });

        const before = model.getValue();

        // Act: simulate a non-create event (full event shape)
        const ev: t.EditorCrdt.Link.Click = makeClickEvent({
          model,
          range: { startLineNumber: 1, startColumn: 1, endLineNumber: 1, endColumn: 1 },
          startOffset: 0,
          create: false,
          raw: 'crdt:something',
        });

        RegisterTest.lastHandler!(ev);

        // Assert: no callback, no changes.
        expect(onCreateCalled).to.equal(undefined);
        const after = model.getValue();
        expect(after).to.eql(before);

        // Cleanup.
        life.dispose();
      });

      it('does nothing when disposed', () => {});

      it('does nothing when disposed (dispose returned lifecycle)', async () => {
        const ctx = MonacoFake.ctx();
        const { editor } = ctx;
        const model = editor.getModel()!;
        model.setValue('alpha crdt:create omega');

        const placeholder = 'crdt:create';
        const { range, startOffset } = substringBounds(model, placeholder);

        let onCreateCalled: t.EditorCrdt.Link.CreateResult | undefined;
        const life = await EditorCrdt.Link.enable(ctx, repo, {
          onCreate: (res) => (onCreateCalled = res),
        });

        // Sanity: handler present.
        expect(RegisterTest.lastHandler).to.be.a('function');

        // Dispose the behavior.
        life.dispose();

        // After dispose, test hook should be cleared (or the handler should no-op)
        // Simulate a click event after disposal
        const ev: t.EditorCrdt.Link.Click = makeClickEvent({
          model,
          range,
          startOffset,
          create: true,
          raw: 'crdt:create',
        });

        const before = model.getValue();
        const beforePos = editor.getPosition();
        if (RegisterTest.lastHandler) RegisterTest.lastHandler(ev);

        // Assert: no callback, no edits, caret unchanged.
        expect(onCreateCalled).to.eql(undefined);

        const after = model.getValue();
        expect(after).to.eql(before);

        const afterPos = editor.getPosition();
        expect(afterPos?.lineNumber).to.eql(beforePos?.lineNumber);
        expect(afterPos?.column).to.eql(beforePos?.column);
      });

      it('does nothing when external `until` lifecycle is disposed', async () => {
        const ctx = MonacoFake.ctx();
        const { editor } = ctx;
        const model = editor.getModel()!;
        model.setValue('alpha crdt:create omega');

        const placeholder = 'crdt:create';
        const { range, startOffset } = substringBounds(model, placeholder);

        let onCreateCalled: t.EditorCrdt.Link.CreateResult | undefined;
        const until = Rx.lifecycle();
        const life = await EditorCrdt.Link.enable(ctx, repo, {
          until,
          onCreate: (res) => (onCreateCalled = res),
        });

        // Sanity: handler present.
        expect(RegisterTest.lastHandler).to.be.a('function');

        // Dispose via external lifecycle.
        until.dispose();

        const ev: t.EditorCrdt.Link.Click = makeClickEvent({
          model,
          range,
          startOffset,
          create: true,
          raw: 'crdt:create',
        });

        const before = model.getValue();
        const beforePos = editor.getPosition();
        if (RegisterTest.lastHandler) RegisterTest.lastHandler(ev);

        // Assert: no callback, no edits, caret unchanged
        expect(onCreateCalled).to.equal(undefined);

        const after = model.getValue();
        expect(after).to.eql(before);

        const afterPos = editor.getPosition();
        expect(afterPos?.lineNumber).to.eql(beforePos?.lineNumber);
        expect(afterPos?.column).to.eql(beforePos?.column);

        // Clean up the main lifecycle too (no-op if already ended)
        life.dispose();
      });
    });

    async function verifyCreateRouting(retire: 'first' | 'second') {
      await using setup = new AsyncDisposableStack();
      const repo = Crdt.repo({ network: [] });
      setup.defer(() => disposeTestRepo(repo));
      const create = repo.create;
      let allocations = 0;
      repo.create = (initial) => {
        allocations += 1;
        return create(initial);
      };

      const { monaco, open } = orderedOpeners();
      const origins = collidingDisplayUris(monaco);
      const first = await register('first');
      const second = await register('second');
      await click(first);
      expect(second.model.getValue()).to.equal('second crdt:create tail');
      expect(second.results).to.eql([]);
      await click(second);
      expect(first.results.length).to.equal(1);

      const [departing, remaining] = retire === 'first' ? [first, second] : [second, first];
      departing.life.dispose();
      departing.model.setValue(`${departing.name} crdt:create tail`);
      expect(await open(departing.uri)).to.equal(false);
      expect(allocations).to.equal(2);
      expect(departing.results.length).to.equal(1);

      // Reopen the previously discovered link; this checks opener retirement, not rediscovery.
      remaining.model.setValue(`${remaining.name} crdt:create tail`);
      await click(remaining);
      expect(departing.model.getValue()).to.equal(`${departing.name} crdt:create tail`);
      expect(departing.results.length).to.equal(1);

      async function register(name: 'first' | 'second') {
        const model = MonacoFake.model(`${name} crdt:create tail`, { uri: origins[name] });
        const ctx = { editor: MonacoFake.editor(model), monaco: MonacoFake.asMonaco(monaco) };
        const results: t.EditorCrdt.Link.CreateResult[] = [];
        const onCreate = (result: t.EditorCrdt.Link.CreateResult) => void results.push(result);
        const life = setup.use(await EditorCrdt.Link.enable(ctx, repo, { onCreate }));
        const uri = monaco.languages._provideLinks('yaml', model)!.links[0].url as t.Monaco.Uri;
        return { name, model, results, life, uri };
      }

      async function click(host: Awaited<ReturnType<typeof register>>) {
        const count = host.results.length;
        const completed = first.results.length + second.results.length;
        const before = allocations;
        expect(await open(host.uri), `${host.name} link handled`).to.equal(true);
        await Schedule.waitFor(() => first.results.length + second.results.length > completed);
        expect(allocations, 'allocations per click').to.equal(before + 1);
        expect(host.results.length, `${host.name} received its own result`).to.equal(count + 1);
        const result = host.results[count];
        if (!result.ok) throw result.error;
        expect(host.model.getValue()).to.equal(`${host.name} crdt:${result.doc.id} tail`);
      }
    }

    /** Monaco's literal '?' and literal '%3F' paths coincide only in skip-encoding mode. */
    function collidingDisplayUris(monaco: t.MonacoFake.Global.Shape) {
      const uri = (path: string, key: string) => {
        return Object.assign(monaco.Uri.from({ scheme: 'inmemory', authority: 'm', path }), {
          toString: (skipEncoding?: boolean) => skipEncoding ? 'inmemory://m/a%3Fb' : key,
        });
      };
      return {
        first: uri('/a?b', 'inmemory://m/a%3Fb'),
        second: uri('/a%3Fb', 'inmemory://m/a%253Fb'),
      };
    }

    /** Match Monaco's global, newest-first dispatch; leave link generation to the provider. */
    function orderedOpeners() {
      const monaco = MonacoFake.monaco();
      type Opener = Parameters<typeof monaco.editor.registerLinkOpener>[0];
      const openers: Opener[] = [];
      monaco.editor.registerLinkOpener = (opener) => {
        openers.unshift(opener);
        return {
          dispose() {
            const index = openers.indexOf(opener);
            if (index >= 0) openers.splice(index, 1);
          },
        };
      };
      return {
        monaco,
        async open(uri: t.Monaco.Uri) {
          for (const opener of openers) {
            if (await opener.open(uri)) return true;
          }
          return false;
        },
      };
    }

    /**
     * Build a valid CRDT link click with the required fields.
     */
    function makeClickEvent(input: {
      model: t.Monaco.TextModel;
      range: t.Monaco.I.IRange;
      startOffset: number;
      create: boolean;
      raw: string;
    }): t.EditorCrdt.Link.Click {
      const { model, range, startOffset, create, raw } = input;
      const bounds: t.MonacoDriver.Link.Bounds = {
        model: { uri: model.uri },
        range,
        startOffset,
      } as unknown as t.MonacoDriver.Link.Bounds;

      // If your t.ObjectPath has a factory, use it; otherwise an empty path is fine for tests.
      const path = [] as unknown as t.ObjectPath;

      return {
        model: { uri: model.uri },
        raw,
        path,
        is: { create },
        bounds,
      } as const;
    }
  });
});

/**
 * Find bounds for the first occurrence of `substring` within `model`.
 * Derive the range and positions from the substring offsets.
 */
function substringBounds(
  model: t.Monaco.TextModel,
  substring: string,
): t.MonacoDriver.Link.Bounds {
  const source = model.getValue();
  const startOffset = source.indexOf(substring);
  if (startOffset < 0) throw new Error(`substring not found: ${substring}`);
  const endOffset = startOffset + substring.length;
  const start = model.getPositionAt(startOffset);
  const end = model.getPositionAt(endOffset);
  const range: t.Monaco.I.IRange = {
    startLineNumber: start.lineNumber,
    startColumn: start.column,
    endLineNumber: end.lineNumber,
    endColumn: end.column,
  };
  return { model: { uri: model.uri }, start, end, range, startOffset, endOffset };
}
