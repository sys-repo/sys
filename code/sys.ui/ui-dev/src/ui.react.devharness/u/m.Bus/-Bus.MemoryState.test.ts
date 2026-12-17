import { describe, expect, it, type t, TestSample } from '../../-test.ts';
import { BusMemoryState } from './Bus.MemoryState.ts';
import { DEFAULTS } from './common.ts';

const renderer = (id: string): t.DevRendererRef => ({ id, fn: () => null });

describe('BusMemoryState', () => {
  it('deep-merges overlapping props writes and replaces arrays from the right', async () => {
    const state = BusMemoryState({ instance: TestSample.instance() });
    await state.change('props:write', (draft) => (draft.render.props = DEFAULTS.props));

    const gate = Promise.withResolvers<void>();
    const delayedRenderer = renderer('delayed');
    const delayed = state.change('props:write', async (draft) => {
      const { host, debug } = draft.render.props!;
      host.layers['1'] = { index: 1 };
      debug.body.renderers = [delayedRenderer];
      await gate.promise;
    });

    await state.change('props:write', (draft) => {
      const { host, debug } = draft.render.props!;
      host.layers['-1'] = { index: -1 };
      debug.body.renderers = [renderer('current'), renderer('current-2')];
    });

    gate.resolve();
    await delayed;

    const { host, debug } = state.current.render.props!;
    expect(host.layers).to.eql({ '1': { index: 1 }, '-1': { index: -1 } });
    expect(debug.body.renderers).to.eql([delayedRenderer]);
  });

  it('materializes getter-only plain-record properties while merging props', async () => {
    const state = BusMemoryState({ instance: TestSample.instance() });
    // Seed the accessor before either write so the merge destination has it too.
    await state.change('props:write', (draft) => {
      const props = DEFAULTS.props;
      props.host.layers['1'] = {
        get index() {
          return 1;
        },
      };
      draft.render.props = props;
    });

    const gate = Promise.withResolvers<void>();
    const delayed = state.change('props:write', () => gate.promise);

    await state.change('props:write', (draft) => {
      draft.render.props!.host.layers['-1'] = { index: -1 };
    });

    gate.resolve();
    await delayed;

    const layers = state.current.render.props!.host.layers;
    expect(layers).to.eql({ '1': { index: 1 }, '-1': { index: -1 } });
    expect(Object.getOwnPropertyDescriptor(layers['1'], 'index')).to.eql({
      value: 1,
      writable: true,
      enumerable: true,
      configurable: true,
    });
  });
});
