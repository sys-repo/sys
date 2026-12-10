import { cloneElement, useEffect, useReducer } from 'react';
import {
  act,
  describe,
  DomMock,
  expect,
  it,
  specimenFixture,
  TestReact,
  within,
} from '../../../-test.ts';
import { D, LocalStorage } from '../common.ts';
import type { DebugSignals } from '../-spec/-SPEC.Debug.tsx';

describe('EventsView specimen: disclosure ownership', () => {
  it('ignore a saved list preference → disclosure still follows the active owner', async () => {
    const key = `dev:${D.displayName}`;
    const legacy = { debug: false, theme: 'Light', mode: 'list' };
    await using fixture = await specimenFixture<DebugSignals>(key, () => {
      LocalStorage.immutable(key, legacy).reset(legacy);
      return import('../-spec/-SPEC.tsx');
    });
    const { host, debug } = fixture;
    const { Debug } = await import('../-spec/-SPEC.Debug.tsx');
    const root = await host.subject();

    // Mount the real subject and honor its attached harness redraw requests.
    function Subject() {
      const [, redraw] = useReducer((n: number) => n + 1, 0);
      useEffect(() => {
        const sub = host.controller.redraw.$.subscribe(() => redraw());
        return () => sub.unsubscribe();
      }, []);
      return cloneElement(root);
    }
    using res = await TestReact.render(
      <>
        <Subject />
        <Debug debug={debug} />
      </>,
    );
    const view = within(res.container);
    const control = (name: string) => view.getByRole('button', { name });
    const click = (name: string) => act(() => control(name).click());
    const number = new Intl.NumberFormat();
    const total = number.format(1000);
    const tail = `${number.format(5)} of ${total}`;
    const id = control(total).getAttribute('aria-controls');
    expect(control('theme: Light')).to.exist;
    expect(view.queryByRole('button', { name: /^mode:/ })).to.eql(null);
    const expectOpen = (open: boolean) => {
      const count = control(open ? tail : total);
      expect(count.getAttribute('aria-controls')).to.eql(id);
      expect(count.getAttribute('aria-expanded')).to.eql(String(open));
    };
    await click(total);
    expectOpen(true);
    await click('disclosure owner: component (useState)');
    expectOpen(false);
    await click('host expanded: false');
    expectOpen(true);
    await click(tail);
    expectOpen(false);
    await click('host expanded: false');
    const count = control(tail);
    await act(() => {
      count.focus();
      count.dispatchEvent(DomMock.Keyboard.keydownEvent('Enter', { bubbles: true }));
      count.dispatchEvent(DomMock.Keyboard.keyupEvent('Enter', { bubbles: true }));
    });
    expectOpen(false);
    await click('host expanded: false');
    await click('disclosure owner: host (dev-harness)');
    expectOpen(false);
    expect(view.queryByRole('button', { name: 'host expanded: true' })).to.eql(null);
    await click('disclosure owner: component (useState)');
    expectOpen(true);

    await click('theme: Light');
    expect(fixture.read()).to.eql({ debug: false, theme: 'Dark' });
  });
});
