import React from 'react';
import { Spec, type t } from '../common.ts';
import { DevTools } from './DevTools.tsx';
import { ButtonSample } from './mod.ts';

export default Spec.describe('sample.DevTools.Button', (e) => {
  const debugSessions = new WeakMap<t.DevCtx, string>();

  e.it('init', (e) => {
    const ctx = Spec.ctx(e);
    ctx.subject
      .display('grid')
      .size([200, null])
      .render((args) => (
        <ButtonSample
          ctx={ctx}
          label='My Button'
          onClick={() => console.info('init/onClick', args)}
        />
      ));
  });

  e.it('Buttons', (e) => {
    const ctx = Spec.ctx(e);
    const session = ctx.toObject().id;
    if (debugSessions.get(ctx) === session) return;
    debugSessions.set(ctx, session);

    const dev = DevTools.init(ctx);
    dev.button((btn) => {
      let count = 0;
      btn.label('increment count').onClick(() => btn.label(`count: ${++count}`));
    });
    dev.button((btn) => {
      let count = 0;
      btn.label('change button label').onClick(() => btn.label(`renamed-${++count}`));
    });
    dev.hr();
    dev.button((btn) => btn.label('👋'));
  });
});
