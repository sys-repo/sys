import React from 'react';
import { createRoot } from 'react-dom/client';
import { Harness, type t as Dev } from '@sys/ui-dev/react/devharness';
import { act, describe, expect, Is, it, Rx, Schedule, Time } from '../-test.ts';
import { Specs } from '../-test/-specs.ts';
import { offlineEditors, rendered } from '../-test/u.fixture.editor-survivor.tsx';
import type { SampleProps } from './t.ts';

describe('Schema Sample', () => {
  it('one document edit during attachment replacement → hide the debug panel on commit', async () => {
    await using offline = await offlineEditors();
    const result = await offline.repo.create({ foo: 'a: 1', 'foo.parsed': { '.': { dev: true } } });
    if (!result.ok) throw result.error;
    const { doc } = result;
    offline.url.searchParams.set('doc', doc.id);

    using bus = new DisposableStack();
    const $ = Rx.subject<Dev.Event>();
    bus.defer(() => $.complete());
    const instance: Dev.DevInstance = {
      id: crypto.randomUUID(),
      bus: { $, fire: (e) => $.next(e) },
    };
    using controller = Harness.Bus.Controller({ instance });
    const { default: spec } = await Specs['driver.monaco: Sample']();
    const suite = await spec.init();
    expect((await controller.load.fire(suite)).error).to.equal(undefined);
    const ctx = await controller.ctx.get();

    // Keep the real Sample mounted while controlling when its next renderer result commits.
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    await using mount = new AsyncDisposableStack();
    mount.defer(() => container.remove());
    mount.defer(() => act(() => root.unmount()));
    const first = await runSample();
    await renderSample(first);
    const editor = await rendered(() => {
      const { signals } = first.props;
      return signals.doc.value?.id === doc.id ? signals.io.editor.value : undefined;
    });
    const visible = () => (ctx.toObject().props.debug.width ?? 0) > 0;
    expect(visible(), 'initial debug panel').to.equal(true);

    const replacement = await runSample();
    using changes = doc.events();
    let delivered = false;
    changes.path(['foo.parsed', '.', 'dev']).$.subscribe(() => {
      delivered = true;
    });
    await act(async () => {
      doc.change((draft) => {
        draft['foo.parsed']['.'].dev = false;
      });
      await Time.waitFor(() => delivered);
    });
    expect(visible(), 'the panel is still visible before replacement commits').to.equal(true);

    const retired = first.props.onRequestRedraw;
    if (Is.nil(retired)) throw new Error('Expected the registered Sample layout callback');
    retired();
    expect(visible(), 'calling the retired callback must not resize the panel').to.equal(true);

    await renderSample(replacement);
    expect(replacement.props.signals.io.editor.value, 'the existing editor stays mounted').to.equal(
      editor,
    );
    expect(visible(), 'the sole document edit is reflected after commit').to.equal(false);

    async function renderSample(sample: React.ReactElement<SampleProps>) {
      await act(async () => {
        root.render(sample);
        await Schedule.macro();
      });
    }

    async function runSample() {
      await act(async () => {
        expect((await controller.run.fire()).error).to.equal(undefined);
      });
      const { subject, size } = ctx.toObject().props;
      const renderer = subject.renderer;
      if (Is.nil(renderer)) throw new Error('Expected the registered Sample renderer');
      const el = await renderer.fn({ id: renderer.id, state: {}, size });
      if (!React.isValidElement<SampleProps>(el)) throw new Error('Expected a Sample element');
      return el;
    }
  });
});
