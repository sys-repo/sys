import { Harness, Spec } from '../../-test.ui.ts';
import { createDebugSignals, Debug } from './-SPEC.Debug.tsx';
import { Root } from './-ui.Root.tsx';
import { Color, D } from './common.ts';

export default Spec.describe(D.displayName, async (e) => {
  const specimen = await createDebugSignals();
  const { theme } = specimen.props;

  e.it('init', (e) => {
    const ctx = Spec.ctx(e);
    const debug = specimen.host(ctx);
    const life = specimen.attach(ctx, {
      subject: {
        size: 'fill-x',
        margin: 100,
        display: 'grid',
        render: () => <Root owner='subject' debug={debug} autoFocus />,
      },
      effects: [
        () => specimen.activate(debug),
        () => void Harness.Theme.background(ctx, theme.value, 1),
        () => {
          debug.listen();
          ctx.redraw();
        },
      ],
    });
    if (life.disposed) return;

    ctx.host.footer
      .padding(0)
      .border(0)
      .render(() => {
        return (
          <Root
            owner='footer'
            debug={debug}
            style={{ marginLeft: 10 }}
            borderTop={`solid 2px ${Color.alpha(Color.theme(theme.value).fg, 0.7)}`}
            contentInset={{
              top: 10,
              bottom: 10,
              lineNumbers: 'off',
              lineNumbersMinChars: 10,
              glyphMargin: false,
            }}
          />
        );
      });
  });

  e.it('ui:debug', (e) => {
    const ctx = Spec.ctx(e);
    ctx.debug.row(<Debug debug={specimen.host(ctx)} />);
  });
});
