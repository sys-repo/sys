import {
  afterEach,
  beforeEach,
  describe,
  DomMock,
  expect,
  Is,
  it,
  MonacoFake,
  renderHook,
} from '../../-test.ts';
import type { t } from './common.ts';
import { useMonacoEditorModule } from './use.MonacoEditorModule.ts';
import { toKeyDownEvent } from './u.keyboard.ts';

describe('MonacoEditor', () => {
  DomMock.init({ beforeEach, afterEach });

  describe('hook: useMonacoEditorModule', () => {
    it('reports that MonacoEditor requires a browser', () => {
      // React still needs the mock DOM to run the hook's effect.
      const globals = globalThis as typeof globalThis & { __SYS_BROWSER_MOCK__: boolean };
      const previous = globals.__SYS_BROWSER_MOCK__;
      globals.__SYS_BROWSER_MOCK__ = false;
      try {
        expect(Is.browser()).to.eql(false);
        expect(() => renderHook(useMonacoEditorModule).unmount()).to.throw(
          Error,
          /^MonacoEditor requires a browser environment\.$/,
        );
      } finally {
        globals.__SYS_BROWSER_MOCK__ = previous;
      }
    });
  });

  describe('keyboard', () => {
    it('maps Monaco keydown event to normalized payload', () => {
      const monaco = MonacoFake.monaco({ cast: true });
      const editor = MonacoFake.editor('');

      let event: Parameters<t.Monaco.Editor['onKeyDown']>[0] extends (e: infer E) => unknown ? E
        : never;
      editor.onKeyDown((e) => {
        event = e;
      });
      editor._fireKeyDown({ key: 'Escape', code: 'Escape', ctrlKey: true, shiftKey: true });

      const res = toKeyDownEvent(editor, monaco, event!);

      expect(res.key).to.eql('Escape');
      expect(res.modifiers).to.eql({
        shift: true,
        alt: false,
        ctrl: true,
        meta: false,
      });
    });
  });
});
