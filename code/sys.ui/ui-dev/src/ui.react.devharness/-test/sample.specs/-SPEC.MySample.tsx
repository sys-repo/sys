import { useState } from 'react';
import { DevBus } from '../../u/m.Bus/mod.ts';
import { Color, COLORS, css, Keyboard, Spec, type t, Time } from '../common.ts';
import { DevTools } from '../sample.DevTools/mod.ts';
import { MySample } from './ui.MySample.tsx';

type Model = { session: string; count: number; throwError: boolean; debugRegistered: boolean };

export default createSpec();

export function createSpec({ rowDelay = 1500 } = {}) {
  const { attach } = Spec.attachments();
  const models = new WeakMap<t.DevCtx, Model>();

  return Spec.describe('MySample', (e) => {
    e.it('init', init);
    e.it('ui:debug', setupDebug);
  });

  function modelFor(ctx: t.DevCtx) {
    const session = ctx.toObject().id;
    const current = models.get(ctx);
    if (current?.session === session) return current;

    const next: Model = { session, count: 0, throwError: false, debugRegistered: false };
    models.set(ctx, next);
    return next;
  }

  function init(e: t.TestHandlerArgs) {
    const ctx = Spec.ctx(e);
    const model = modelFor(ctx);
    const onClick = () => {
      ctx.subject.backgroundColor(1);
      model.count++;
      return ctx.redraw('subject');
    };

    attach(ctx, {
      effects: [() => {
        // NB: Test helpful to ensure errors don't occur on headless run (aka. server/CI).
        const shortcut = Keyboard.on('CMD + KeyK', (e) => console.log('keyboard', e.pattern));
        return () => shortcut.dispose();
      }],
    });
    ctx.host.header.render(<div>Header</div>);
    ctx.host.footer.render(<div>Footer</div>);

    const styles = {
      above: css({ padding: 20 }),
      below: css({ Absolute: [null, 20, 20, null] }),
    };
    ctx.host.layer(1).render(() => <div className={styles.above.class}>Layer Above</div>);
    ctx.host.layer(-1).render(() => <div className={styles.below.class}>Layer Below</div>);

    ctx.subject
      .size([300, 200])
      .display('flex')
      .backgroundColor('rgba(255, 0, 0, 0.1)' /* RED */)
      .render(({ size }) => <Root model={model} size={size} onClick={onClick} />);
  }

  function setupDebug(e: t.TestHandlerArgs) {
    const ctx = Spec.ctx(e);
    const model = modelFor(ctx);
    if (model.debugRegistered) return;
    model.debugRegistered = true;

    const dev = DevTools.init(ctx);
    const debug = ctx.debug;
    const increment = (delta: number) => {
      model.count += delta;
      return ctx.redraw('subject');
    };

    debug.header.padding(0).render(<ComponentSample title='header' />);
    debug.footer.border(-0.15).render(<ComponentSample title='footer' />);

    debug.row(<ComponentSample title='row: simple element' />);
    debug.row(() => <ComponentSample title='row: via function' />);
    debug.row(async () => {
      if (rowDelay > 0) await Time.wait(rowDelay);
      return <ComponentSample title='row: after delay' />;
    });
    dev.hr();

    dev
      .button((btn) => {
        let _count = 0;
        btn.label('rename (self)').onClick((e) => {
          _count++;
          e.label(`renamed-${_count}`);
        });
      })
      .hr();

    dev
      .button((btn) => btn.label('run specs').onClick(() => ctx.run()))
      .button((btn) => btn.label('run specs (reset)').onClick(() => ctx.run({ reset: true })))
      .button((btn) =>
        btn.label('throw error').onClick(() => {
          model.throwError = true;
          return ctx.redraw('subject');
        })
      )
      .hr();

    debug.row(<div>Sample state</div>);
    dev
      .button((btn) => btn.label('increment (+)').onClick(() => increment(1)))
      .button((btn) => btn.label('decrement (-)').onClick(() => increment(-1)))
      .hr();

    debug.row(<div>Harness</div>);
    dev.button((btn) => {
      let _count = 0;
      btn.label('get info').onClick(async (e) => {
        _count++;
        using events = DevBus.events(ctx);
        const info = await events.info.get();
        console.group('🌳 info');
        console.info('info', info);
        console.info('info.render.props:', info.render.props);
        console.info('info.render.props.debug:', info.render.props?.debug);
        e.label(`get info-${_count}`);
        console.groupEnd();
      });
    });

    dev
      .button((btn) => btn.label('ctx.redraw( all ) - default').onClick(() => ctx.redraw()))
      .button((btn) => btn.label('ctx.redraw( subject )').onClick(() => ctx.redraw('subject')))
      .button((btn) => btn.label('ctx.redraw( harness )').onClick(() => ctx.redraw('harness')))
      .button((btn) => btn.label('ctx.redraw( debug )').onClick(() => ctx.redraw('debug')));

    dev
      .hr()
      .button((btn) => btn.label('debug.width: 400').onClick((e) => e.ctx.debug.width(400)))
      .button((btn) => btn.label('debug.width: 250').onClick((e) => e.ctx.debug.width(250)))
      .button((btn) => btn.label('debug.width: 0').onClick((e) => e.ctx.debug.width(-99)))
      .button((btn) =>
        btn.label('debug.width: <null> (no render)').onClick((e) => e.ctx.debug.width(null))
      )
      .hr()
      .button((btn) => btn.label('size: 300, 200').onClick((e) => e.ctx.subject.size([300, 200])))
      .button((btn) => btn.label('size: fill').onClick((e) => e.ctx.subject.size('fill')))
      .button((btn) => btn.label('size: fill-x').onClick((e) => e.ctx.subject.size('fill-x')))
      .button((btn) => btn.label('size: fill-y').onClick((e) => e.ctx.subject.size('fill-y')))
      .hr();

    debug.row(<div>Host</div>);
    dev
      .button((btn) =>
        btn.label('theme: light').onClick(() => {
          ctx.host.color(null).backgroundColor(null).tracelineColor(null);
          // ctx.subject.color(COLORS.DARK);
        })
      )
      .button((btn) =>
        btn.label('theme: dark').onClick(() => {
          ctx.host.color(COLORS.WHITE).backgroundColor(COLORS.DARK).tracelineColor(0.1);
          // ctx.subject.color(COLORS.WHITE);
        })
      )
      .button((btn) =>
        btn.label('background image: "url"').onClick(() => {
          const url =
            'https://images.unsplash.com/photo-1558591710-4b4a1ae0f04d?ixlib=rb-4.0.3&ixid=MnwxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8&auto=format&fit=crop&w=1287&q=80';
          ctx.host.backgroundImage({ url, margin: 60, opacity: 0.3 });
        })
      )
      .button((btn) =>
        btn.label('background image: null').onClick(() => ctx.host.backgroundImage(null))
      )
      .hr();

    debug.row(<div>Debug Panel</div>);
    dev
      .button((btn) => btn.label('scroll: true').onClick(() => ctx.debug.scroll(true)))
      .button((btn) => btn.label('scroll: false').onClick(() => ctx.debug.scroll(false)))
      .button((btn) => btn.label('padding: 0').onClick(() => ctx.debug.padding(0)))
      .button((btn) => btn.label('padding: [default]').onClick(() => ctx.debug.padding(null)));
  }
}

type RootProps = { model: Readonly<Model>; size: t.DevRenderedSize; onClick: () => void };

function Root({ model, size, onClick }: RootProps) {
  return (
    <MySample
      style={{ flex: 1 }}
      text='MySample'
      data={{ count: model.count, 'size.host': size.host }}
      throwError={model.throwError}
      onClick={onClick}
    />
  );
}

/**
 * Helpers
 */

type P = { title?: string };
const ComponentSample = (props: P = {}) => {
  /**
   * NOTE: ensuring hooks behave as expected.
   */
  const [isOver, setOver] = useState(false);
  const over = (isOver: boolean) => () => setOver(isOver);

  const { title = 'Plain Component' } = props;
  const styles = {
    base: css({
      backgroundColor: 'rgba(255, 0, 0, 0.1)', /* RED */
      padding: 7,
      cursor: 'default',
    }),
    inner: css({
      Padding: [5, 10],
      border: `dashed 1px ${Color.toGrayAlpha(-0.25)}`,
      borderRadius: 5,
    }),
  };
  return (
    <div className={styles.base.class}>
      <div className={styles.inner.class} onMouseEnter={over(true)} onMouseLeave={over(false)}>
        {title}
        {isOver ? ' - over' : ''}
      </div>
    </div>
  );
};
