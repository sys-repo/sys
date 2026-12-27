import { useState } from 'react';
import { EventsView } from '@sys/ui-components/react/event';
import { KeyValue } from '@sys/ui-components/react/key-value';
import {
  act,
  afterAll,
  beforeAll,
  describe,
  DomMock,
  EsmAssert,
  expect,
  it,
  Path,
  TestReact,
  within,
} from '../../../-test.ts';
import { keydown } from '../../KeyValue/-test/u.fixture.keyboard.ts';
import { current, history, number, openDisclosure } from './u.fixture.ts';

const observed = { kind: 'sample:observed' } as const;
const finished = { kind: 'sample:finished', result: 'Complete' } as const;
const button = 'button, [role="button"]';

/** Read the content supplied by the test renderer, independent of the viewer's row markup. */
function rendered(root: Element) {
  return [...root.querySelectorAll('em')].map((el) => el.textContent);
}

describe('EventsView', () => {
  DomMock.init({ beforeAll, afterAll });

  it('no occurrences → latest and count both report absence', async () => {
    using res = await TestReact.render(
      <EventsView.UI items={[]} labels={{ latest: 'Latest', events: 'Count' }} />,
    );
    expect(res.container.textContent).to.eql('Latest—Count—');
  });

  it('toggle the count → reveal one persistent panel below the summary', async () => {
    const older = Array.from(
      { length: 995 },
      (_, i) => ({ kind: 'sample:ready', id: `ready:${i}` }) as const,
    );
    const repeats = Array.from({ length: 4 }, (_, i) => ({ ...observed, id: `observed:${i}` }));
    const items = Object.freeze([...older, ...repeats, { ...finished, id: 'finished' }]);
    const keyed: string[] = [];
    using res = await TestReact.render(
      <EventsView.UI
        items={items}
        tail={5}
        getOccurrenceKey={(event) => {
          keyed.push(event.id);
          return event.id;
        }}
        renderItem={(event) => (
          <em>{event.kind === 'sample:finished' ? event.result : event.kind}</em>
        )}
      />,
    );
    const { container } = res;
    const view = within(container);
    const label = view.getByText('events');
    const count = view.getByRole('button', { name: number.format(items.length) });
    expect(view.getAllByRole('button')).to.eql([count]);
    expect(label.closest(`${button}, a, [tabindex]`)).to.eql(null);
    const id = count.getAttribute('aria-controls')!;
    const panel = document.getElementById(id)!;
    const expectDisclosure = (expanded: boolean) => {
      expect(count.getAttribute('aria-controls')).to.eql(id);
      expect(count.getAttribute('aria-expanded')).to.eql(String(expanded));
      expect(document.getElementById(id)).to.equal(panel);
      expect(panel.hidden).to.eql(!expanded);
    };
    act(() => label.click());
    expectDisclosure(false);
    expect(panel.childElementCount).to.eql(0);
    expect(rendered(container)).to.eql(['Complete']); // Latest supplied event, no history yet.
    expect(keyed).to.eql([]);
    expect(count.closest('[data-component$=":KeyValue"]')?.nextElementSibling === panel).to.eql(
      true,
    );
    act(() => {
      count.focus();
      count.click();
    });
    expect(document.activeElement).to.equal(count);
    expectDisclosure(true);
    expect(count.textContent).to.eql(`${number.format(5)} of ${number.format(items.length)}`);
    expect([...new Set(keyed)]).to.eql(['finished', ...repeats.map(({ id }) => id).reverse()]);
    expect(rendered(panel)).to.eql(['Complete', ...repeats.map(({ kind }) => kind)]);
    for (const n of [1000, 999, 998, 997, 996]) within(panel).getByText(number.format(n));
    expect(container.querySelector('[role="status"], [aria-live]')).to.eql(null); // Host announces.
    const projections = keyed.length;
    const { panel: visiblePanel, root } = history(container);
    expect(visiblePanel).to.equal(panel);
    act(() => root.focus());
    keydown(root, 'ArrowDown');
    expect(current(root)?.textContent).to.include('Complete');
    expect(keyed.length).to.eql(projections);
    act(() => {
      count.focus();
      count.click();
    });
    expect(document.activeElement).to.equal(count);
    expectDisclosure(false);
    expect(panel.childElementCount).to.eql(0);
    expect(rendered(container)).to.eql(['Complete']);
  });

  it('Right opens and Left closes on the focused count → retain focus without selecting a row', async () => {
    using res = await TestReact.render(<EventsView.UI items={[observed, finished]} />);
    const view = within(res.container);
    const count = view.getByRole('button', { name: number.format(2) });

    expect(keydown(count, 'ArrowRight').defaultPrevented).to.be.false;
    act(() => count.focus());
    for (const modifier of ['altKey', 'ctrlKey', 'metaKey', 'shiftKey', 'isComposing'] as const) {
      const event = keydown(count, 'ArrowRight', { [modifier]: true });
      expect(event.defaultPrevented, modifier).to.be.false;
    }
    const caption = within(count).getByText(number.format(2));
    expect(keydown(caption, 'ArrowRight').defaultPrevented).to.be.false;
    expect(keydown(count, 'ArrowLeft').defaultPrevented).to.be.false;
    expect(count.getAttribute('aria-expanded')).to.eql('false');
    expect(keydown(count, 'ArrowRight').defaultPrevented).to.be.true;
    expect(count.getAttribute('aria-expanded')).to.eql('true');
    expect(document.activeElement).to.equal(count);
    const { panel } = history(res.container);
    expect(current(panel)).to.eql(null);
    expect(keydown(count, 'ArrowRight').defaultPrevented).to.be.false;
    expect(keydown(count, 'ArrowLeft', { shiftKey: true }).defaultPrevented).to.be.false;
    expect(keydown(count, 'ArrowLeft').defaultPrevented).to.be.true;
    expect(count.getAttribute('aria-expanded')).to.eql('false');
    expect(panel.hidden).to.eql(true);
    expect(document.activeElement).to.equal(count);
  });

  it('directional keys request once per press → honor host refusal and leave embedded counts alone', async () => {
    for (const [expanded, key] of [[false, 'ArrowRight'], [true, 'ArrowLeft']] as const) {
      const requests: boolean[] = [];
      const disclosure = { expanded, onToggle: (next: boolean) => requests.push(next) };
      using res = await TestReact.render(
        <>
          <EventsView.UI items={[observed, finished]} disclosure={disclosure} />
          <EventsView.Value items={[observed]} disclosure={disclosure} />
        </>,
      );
      const view = within(res.container);
      const embedded = view.getByRole('button', { name: number.format(1) });
      act(() => embedded.focus());
      expect(keydown(embedded, key).defaultPrevented).to.be.false;
      expect(requests).to.eql([]);

      const count = view.getByRole('button', { name: number.format(2) });
      act(() => count.focus());
      expect(keydown(count, key).defaultPrevented).to.be.true;
      expect(keydown(count, key, { repeat: true }).defaultPrevented).to.be.true;
      expect(requests).to.eql([!expanded]);
      expect(count.getAttribute('aria-expanded')).to.eql(String(expanded));
      const panel = document.getElementById(count.getAttribute('aria-controls')!);
      expect(panel?.hidden).to.eql(!expanded);
      expect(document.activeElement).to.equal(count);
    }
  });

  it('host owns the requested value even when a request is declined or history is hidden', async () => {
    const requests: boolean[] = [];
    const items = [observed, finished];
    type Knobs = { expanded: boolean; tail: number; empty?: boolean };
    let set!: (next: Knobs) => void;
    function Host() {
      const [knobs, update] = useState<Knobs>({ expanded: false, tail: 5 });
      set = update;
      return (
        <EventsView.UI
          items={knobs.empty ? [] : items}
          tail={knobs.tail}
          disclosure={{ expanded: knobs.expanded, onToggle: (next) => requests.push(next) }}
        />
      );
    }
    using res = await TestReact.render(<Host />);
    const view = within(res.container);
    const count = () => view.getByRole('button', { name: number.format(2) });
    const id = count().getAttribute('aria-controls')!;
    const glyph = count().querySelector<HTMLElement>('span[aria-hidden="true"]')!;
    const angle = () => glyph.style.getPropertyValue('--sys-disclosure-angle');
    expect(glyph.querySelector('svg')?.getAttribute('width')).to.eql('14');
    expect(glyph.hasAttribute('tabindex')).to.eql(false);
    expect(angle()).to.eql('0deg');
    act(() => glyph.click());
    expect(requests).to.eql([true]);
    expect(angle()).to.eql('0deg');
    expect(count().getAttribute('aria-expanded')).to.eql('false');
    expect(document.getElementById(id)?.hidden).to.eql(true);
    act(() => set({ expanded: true, tail: 5 }));
    expect(count().getAttribute('aria-expanded')).to.eql('true');
    expect(document.getElementById(id)?.hidden).to.eql(false);
    expect(angle()).to.eql('90deg');
    act(() => within(count()).getByText(number.format(2)).click());
    expect(angle()).to.eql('90deg');
    expect(count().getAttribute('aria-expanded')).to.eql('true');
    expect(document.getElementById(id)?.hidden).to.eql(false);
    act(() => set({ expanded: true, tail: 0 }));
    view.getByText('2');
    expect(view.queryAllByRole('button')).to.eql([]);
    expect(document.getElementById(id)).to.eql(null);
    act(() => set({ expanded: true, tail: 5 }));
    expect(count().getAttribute('aria-expanded')).to.eql('true');
    act(() => set({ expanded: true, tail: 5, empty: true }));
    act(() => set({ expanded: true, tail: 5 }));
    expect(document.getElementById(id)?.hidden).to.eql(false);
    expect(requests).to.eql([true, false]);
  });

  it('disclosure and Copy availability change → preserve focused summary labels and count', async () => {
    const items = [observed];
    const binding = { expanded: false, onToggle: () => {} };
    type Phase = 'empty' | 'local' | 'host';
    let change!: (phase: Phase) => void;
    function Host() {
      const [phase, setPhase] = useState<Phase>('empty');
      change = setPhase;
      return (
        <EventsView.UI
          labels={{
            latest: <button type='button'>Inspect latest</button>,
            events: <button type='button'>Inspect events</button>,
          }}
          copy={phase !== 'host'}
          items={phase === 'empty' ? [] : items}
          disclosure={phase === 'host' ? binding : undefined}
        />
      );
    }
    using res = await TestReact.render(<Host />);
    const view = within(res.container);
    function check(name: string, phases: Phase[]) {
      const control = view.getByRole('button', { name });
      act(() => control.focus());
      for (const phase of phases) {
        act(() => change(phase));
        expect(view.getByRole('button', { name }) === control, `${name} in ${phase}`).to.be.true;
        expect(document.activeElement).to.equal(control);
      }
    }
    check('Inspect latest', ['local', 'host', 'local', 'empty']);
    check('Inspect events', ['local', 'host', 'local', 'empty']);
    act(() => change('local'));
    check(number.format(1), ['host', 'local']);
  });

  it('open history with mono values → keep both count captions sans-serif', async () => {
    using res = await TestReact.render(
      <EventsView.UI items={[observed, finished]} tail={1} mono />,
    );
    const view = within(res.container);
    const checkCaption = (text: string) => {
      const { fontFamily, userSelect } = view.getByText(text).style;
      expect([fontFamily, userSelect]).to.eql(['sans-serif', 'none']);
    };
    checkCaption('2');
    act(() => view.getByRole('button', { name: '2' }).click());
    checkCaption('1 of 2');
  });

  it('zero visible events → show the supplied count without a disclosure control', async () => {
    using res = await TestReact.render(<EventsView.UI items={[observed, finished]} tail={0} />);
    const view = within(res.container);
    expect(view.queryAllByRole('button')).to.eql([]);
    expect(view.getByText(number.format(2)).style.userSelect).to.eql('');
    expect(res.container.querySelector('svg')).to.eql(null);
    view.getByText(finished.kind);
  });

  it('open count follows same-length replacement and starts closed after the source empties', async () => {
    type Entry = { kind: string };
    let set!: (items: readonly Entry[]) => void;
    let limit!: (n: number) => void;
    function Host() {
      const [items, update] = useState<readonly Entry[]>([observed]);
      const [tail, setTail] = useState(5);
      set = update;
      limit = setTail;
      return <EventsView.Value items={items} tail={tail} />;
    }
    using res = await TestReact.render(<Host />);
    const { container } = res;
    act(() => container.querySelector<HTMLElement>(button)!.click());
    expect(container.textContent).to.include(observed.kind);
    act(() => set([finished]));
    expect(container.textContent).to.include(finished.kind);
    expect(container.textContent).not.to.include(observed.kind);
    act(() => limit(0));
    expect(container.querySelector(button)).to.eql(null);
    act(() => limit(5));
    expect(container.textContent).to.include(finished.kind);
    act(() => set([]));
    expect(container.textContent).to.eql('—');
    expect(container.querySelector(button)).to.eql(null);
    act(() => set([finished]));
    expect(container.textContent).to.eql(number.format(1));
  });

  it('expanded embedded count renders its requested tail inside the host frame', async () => {
    const items = [observed, finished] as const;
    const cases = [
      [1.9, [finished.kind]],
      [Infinity, [finished.kind, observed.kind]],
    ] as const;
    for (const [tail, expected] of cases) {
      const value = (
        <EventsView.Value items={items} tail={tail} renderItem={(e) => <em>{e.kind}</em>} />
      );
      const history = <section aria-label='History entries'>{value}</section>;
      using res = await TestReact.render(<KeyValue.UI items={[{ k: 'History', v: history }]} />);
      const entries = within(res.container).getByRole('region', { name: 'History entries' });
      const count = within(entries).getByRole('button', { name: number.format(items.length) });
      expect(rendered(entries)).to.eql([]);
      act(() => count.click());
      const panel = document.getElementById(count.getAttribute('aria-controls')!)!;
      expect(entries.contains(panel)).to.eql(true);
      expect(rendered(panel)).to.eql(expected);
      expect(within(panel).queryAllByRole('listitem')).to.have.length(
        expected.length > 1 ? expected.length : 0,
      );
      expect(res.container.querySelectorAll('[data-component$=":KeyValue"]').length).to.eql(1);
    }
  });

  it('embedded and standalone counts reference independent panels; custom labels stay plain', async () => {
    using res = await TestReact.render(
      <>
        <EventsView.UI items={[observed]} labels={{ events: 'History' }} />
        <EventsView.Value items={[finished]} disclosure={openDisclosure} />
      </>,
    );
    const view = within(res.container);
    expect(view.getByText('History').closest(button)).to.eql(null);
    const controls = view.getAllByRole('button');
    expect(controls.map((el) => el.querySelectorAll('svg').length)).to.eql([1, 0]);
    const panels = controls.map((el) =>
      document.getElementById(el.getAttribute('aria-controls')!)!
    );
    expect(panels.map((el) => el.hidden)).to.eql([true, false]);
    expect(panels[1].textContent).to.include(finished.kind);
  });

  it('keeps the event bus and DevHarness out of the public runtime leaf', async () => {
    await EsmAssert.runtimeGraphBoundary({
      entry: Path.fromFileUrl(import.meta.resolve('@sys/ui-components/react/event')),
      forbiddenImports: ['@sys/event', '@sys/ui-dev', '@sys/ui-components/react/dev'],
      forbiddenPathIncludes: ['/-spec/', '/-test/', '/-test.ui.ts', '/src/ui.react/dev/'],
    });
  });

  it('types require tagged events and complete bindings, with no list mode', () => {
    // @ts-expect-error Standalone readouts open history from the count.
    void <EventsView.UI items={[]} mode='list' />;
    // @ts-expect-error Embedded readouts also open history from the count.
    void <EventsView.Value items={[]} mode='list' />;
    // @ts-expect-error A renderer does not make an untagged event valid.
    void <EventsView.Value items={[{ type: 'untagged' }]} renderItem={() => 'custom'} />;
    // @ts-expect-error A host-owned snapshot needs a writer.
    void <EventsView.UI items={[]} disclosure={{ expanded: false }} />;
    // @ts-expect-error A writer alone cannot supply the current snapshot.
    void <EventsView.Value items={[]} disclosure={{ onToggle: () => {} }} />;
  });
});
