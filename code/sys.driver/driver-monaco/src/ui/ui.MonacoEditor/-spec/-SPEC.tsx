import { Color, Harness, Monaco, PathView, Signal, Spec } from '../../-test.ui.ts';
import { MonacoEditor } from '../mod.ts';
import { Debug, createDebugSignals } from './-SPEC.Debug.tsx';

export default Spec.describe('MonacoEditor', (e) => {
  const debug = createDebugSignals();
  const p = debug.props;

  function HostSubject() {
    const v = Signal.toObject(p);
    return (
      <MonacoEditor
        debug={v.debug}
        theme={v.theme}
        //
        defaultValue={v.defaultValue}
        placeholder={v.placeholder}
        language={v.language}
        //
        enabled={v.enabled}
        autoFocus={v.autoFocus}
        minimap={v.minimap}
        readOnly={v.readOnly}
        tabSize={v.tabSize}
        wordWrap={v.wordWrap}
        fontSize={v.fontSize}
        spinning={v.spinning}
        contentInset={v.contentInset}
        //
        onKeyDown={(e) => {
          console.info(`⚡️ MonacoEditor.onKeyDown:`, e);
        }}
        onMounted={(e) => {
          const { editor } = e;
          console.info(`⚡️ MonacoEditor.onMounted:`, e);
          p.editor.value = editor;

          // Listeners:
          const path = Monaco.Yaml.Path.observe({ editor }, e.dispose$);
          path.$.subscribe((e) => (p.selectedPath.value = e.path));
        }}
      />
    );
  }

  function HostPath() {
    const v = Signal.toObject(p);
    if ((v.selectedPath ?? []).length === 0) return null;
    return (
      <PathView
        style={{ Absolute: [null, 17, -30, 17] }}
        prefix={'Monaco.Dev.PathView:'}
        prefixColor={Color.CYAN}
        path={v.selectedPath}
        theme={v.theme}
      />
    );
  }

  function Root() {
    return (
      <>
        <HostSubject />
        <HostPath />
      </>
    );
  }

  e.it('init', (e) => {
    const ctx = Spec.ctx(e);

    debug.attach(ctx, {
      subject: {
        size: 'fill',
        margin: 150,
        display: 'grid',
        render: () => (p.render.value ? <Root /> : null),
      },
      effects: [
        () => void Harness.Theme.background(ctx, p.theme.value, 1),
        () => {
          debug.listen();
          ctx.redraw();
        },
      ],
    });
  });

  e.it('ui:debug', (e) => {
    const ctx = Spec.ctx(e);
    ctx.debug.row(<Debug debug={debug} />);
  });
});
