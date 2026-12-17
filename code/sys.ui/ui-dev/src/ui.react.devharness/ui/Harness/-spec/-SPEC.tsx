import { D, Harness, Spec } from './common.ts';

export default Spec.describe(D.name, (e) => {
  e.it('init', (e) => {
    const ctx = Spec.ctx(e);
    const bundle = import('../../../-test/sample.specs/-SPEC.MySample.tsx');

    ctx.subject
      .size('fill')
      .display('flex')
      .render(() => <Harness style={{ Absolute: 0 }} spec={() => bundle} />);
  });
});
