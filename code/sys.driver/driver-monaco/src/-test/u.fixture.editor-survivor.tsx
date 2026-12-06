import { loader } from '@monaco-editor/react';
import type { TestSuiteModel } from '@sys/testing/t';
import { Harness, type t as Dev } from '@sys/ui-dev/react/devharness';
import { TestReact } from '@sys/ui-react/testing/server';
import {
  act,
  Crdt,
  DomMock,
  expect,
  Is,
  MonacoFake,
  Rx,
  Schedule,
  type t,
  Time,
} from '../-test.ts';
import { disposeTestRepo } from './u.repo.ts';

/** Isolate browser globals, repository transport and Monaco loading before either suite initializes. */
export async function offlineEditors() {
  await using setup = new AsyncDisposableStack();
  DomMock.polyfill();
  setup.defer(DomMock.unpolyfill);
  const url = new URL('http://localhost:8080/');
  const storage = document.defaultView!.localStorage;
  for (const [key, value] of [['location', url], ['localStorage', storage]] as const) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    setup.defer(() => {
      if (!Is.nil(previous)) Object.defineProperty(globalThis, key, previous);
      else Reflect.deleteProperty(globalThis, key);
    });
  }

  const repo = Crdt.repo({ network: [] });
  const createRepo = Crdt.repo;
  Crdt.repo = () => repo;
  setup.defer(() => {
    Crdt.repo = createRepo;
    return disposeTestRepo(repo);
  });
  const runtime = fakeEditorRuntime();
  const init = loader.init;
  loader.init = () => Object.assign(Promise.resolve(runtime.monaco), { cancel() {} });
  setup.defer(() => {
    loader.init = init;
  });

  const life = setup.move();
  return {
    repo,
    url,
    storage,
    model: runtime.model,
    [Symbol.asyncDispose]: () => life.disposeAsync(),
  };
}

/** Mount a real harness with its own address and transport. Reset and unmount are separate. */
export async function mountHost(suite: TestSuiteModel) {
  using setup = new DisposableStack();
  const $ = Rx.subject<Dev.Event>();
  setup.defer(() => $.complete());
  const instance: Dev.DevInstance = { id: crypto.randomUUID(), bus: { $, fire: (e) => $.next(e) } };
  const events = setup.use(Harness.Bus.Events({ instance }));
  const view = setup.use(await TestReact.render(<Harness.UI instance={instance} spec={suite} />));
  const life = setup.move();
  return {
    container: view.container,
    async reset() {
      const result = await events.reset.fire();
      expect(result.error).to.equal(undefined);
    },
    dispose: () => life.dispose(),
    [Symbol.dispose]: () => life.dispose(),
  };
}

/** Give React a turn to mount before each lookup. */
export async function rendered<T extends object>(find: () => T | undefined): Promise<T> {
  const found = await Time.waitFor(async () => {
    await act(() => Schedule.macro());
    return find();
  });
  return found!; // waitFor only resolves with a truthy result.
}

/** Keep the real React wrapper, controllers and bindings. Substitute only Monaco's browser runtime. */
function fakeEditorRuntime() {
  const monaco = MonacoFake.monaco({ cast: true });
  const models = new WeakMap<HTMLElement, t.Monaco.TextModel>();
  const noop = () => {};
  Object.assign(monaco, { KeyMod: { CtrlCmd: 1 }, KeyCode: { KeyL: 2 } });
  Object.assign(monaco.languages, { registerCompletionItemProvider: noop });
  Object.assign(monaco.editor, {
    setTheme: noop,
    defineTheme: noop,
    addKeybindingRule: noop,
    onDidChangeMarkers: () => ({ dispose: noop }),
    create(node: HTMLElement, { model }: { model: t.Monaco.TextModel }) {
      const editor = MonacoFake.editor(model);
      models.set(node, model);
      model.updateOptions = noop;
      model.pushEditOperations = (_cursor, edits) => {
        editor.executeEdits('test', edits);
        return null;
      };
      return Object.assign(editor, {
        getValue: () => model.getValue(),
        focus: noop,
        dispose: noop,
        restoreViewState: noop,
        onDidChangeModelContent: model.onDidChangeContent,
      });
    },
  });
  return {
    monaco,
    model(container: HTMLElement) {
      return Iterator.from(container.querySelectorAll<HTMLElement>('*'))
        .map((el) => models.get(el))
        .filter((model) => !Is.nil(model))
        .next().value;
    },
  };
}
