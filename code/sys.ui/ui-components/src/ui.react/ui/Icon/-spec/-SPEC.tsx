import { Spec } from '../../-test.ui.ts';
import { Debug } from './-SPEC.Debug.tsx';
import { Icons } from './-SPEC.sample.ts';

export default Spec.describe('Icon', (e) => {
  e.it('init', (e) => {
    const ctx = Spec.ctx(e);
    ctx.subject
      .backgroundColor(1)
      .display('grid')
      .render(() => (
        <div>
          <Icons.Face size={150} onClick={(e) => console.info('⚡️ onClick:', e)} />
        </div>
      ));
  });

  e.it('ui:debug', (e) => {
    const ctx = Spec.ctx(e);
    ctx.debug.row(<Debug ctx={{}} />);
  });
});
