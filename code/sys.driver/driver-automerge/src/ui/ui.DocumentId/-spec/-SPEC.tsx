import { Harness, Signal, Spec, type t } from '../../-test.ui.ts';

import { Color, css, D, Dev } from './common.ts';
import { DocumentId } from '../mod.ts';
import { Repo } from '../../ui.Repo/mod.ts';
import { createDebugSignals, Debug } from './-SPEC.Debug.tsx';

type SampleDoc = { count: number; text?: string };

export default Spec.describe(D.displayName, async (e) => {
  const debug = await createDebugSignals();
  const repo = debug.repo;
  const p = debug.props;

  function Root() {
    const v = Signal.toObject(p);

    /**
     * NOTE: either pass down the hook (instance)
     *       OR the setup arguments for the hook.
     */
    const args: t.DocumentId.Hook.Args<SampleDoc> = {
      repo: v.passRepo ? repo : undefined,
      signals: { doc: p.doc, textbox: p.textbox, path: p.path },
      initial: () => ({ count: 0 }), // NB: dynamic generator.
      readOnly: v.readOnly,
      url: v.url,
      urlKey: v.urlKey,
      storageKey: v.storageKey,
    };

    const hook = DocumentId.useController(args);

    /**
     * Render:
     */
    const theme = Color.theme(p.theme.value);

    const elDebug = v.debug && (
      <div className={css({ Absolute: [null, 0, -25, 25] }).class}>
        <Dev.ObjectView
          name={'doc'}
          data={p.doc.value?.current}
          style={{ Absolute: [null, 0, null, 0] }}
          theme={v.theme}
        />
      </div>
    );

    return (
      <>
        {elDebug}

        <DocumentId.View
          debug={v.debug}
          theme={v.theme}
          //
          controller={v.controlled ? hook : args} // ← NB: "controlled" OR "uncontrolled"
          label={v.label}
          placeholder={v.placeholder}
          enabled={v.enabled}
          autoFocus={v.autoFocus}
          background={theme.is.dark ? -0.06 : -0.04}
          //
          onReady={(e) => console.info(`🌳 Input.DocumentId.onReady:`, e)}
          onChange={(e) => console.info(`⚡️ Input.DocumentId.onChange:`, e)}
        />
      </>
    );
  }

  e.it('init', (e) => {
    const ctx = Spec.ctx(e);

    debug.attach(ctx, {
      subject: { size: [480, null], display: 'grid', render: () => <Root /> },
      effects: [
        () => void Harness.Theme.background(ctx, p.theme.value, 1),
        () => {
          debug.listen();
          ctx.redraw();
        },
      ],
    });

    ctx.debug.header
      .padding(0)
      .border(-0.1)
      .render(() => {
        const v = Signal.toObject(p);
        return (
          <DocumentId.View
            theme={'Light'}
            buttonStyle={{ margin: 4 }}
            controller={{
              repo: v.passRepo ? repo : undefined,
              signals: { doc: p.doc, textbox: p.textbox },
              initial: { count: 0, text: '' }, // NB: static version.
              url: v.url,
              urlKey: v.urlKey,
              storageKey: p.storageKey.value,
            }}
          />
        );
      });

    ctx.debug.footer
      .border(-0.1)
      .padding(10)
      .render(() => {
        const v = Signal.toObject(p);
        return <Repo.SyncSwitch repo={repo} storageKey={v.storageKey} />;
      });
  });

  e.it('ui:debug', (e) => {
    const ctx = Spec.ctx(e);
    ctx.debug.row(<Debug debug={debug} />);
  });
});
