import {
  act,
  afterEach,
  beforeEach,
  describe,
  DomMock,
  expect,
  it,
  type t,
  TestReact,
  within,
} from '../../../-test.ts';
import { KeyValue } from '../../KeyValue/mod.ts';
import { Switches } from '../mod.ts';

describe('KeyValue.Switches: label interaction', () => {
  DomMock.init({ beforeEach, afterEach });

  it('toggles a row from its label', async () => {
    const events: string[] = [];
    const res = await TestReact.render(
      <Switches.UI
        items={[
          {
            id: 'alpha',
            label: 'Alpha label',
            value: false,
            onToggle: (e) => {
              const type = e.source.kind === 'pointer' ? e.source.event.type : '';
              events.push(`${e.item.id}:${e.index}:${e.current}:${e.next}:${type}`);
            },
          },
        ]}
      />,
      { strict: false },
    );

    const label = res.container.querySelector(
      '[data-component="KeyValue.Switches.Label"]',
    ) as HTMLElement;
    const button = res.container.querySelector('button[role="switch"]') as HTMLButtonElement;
    expect(label.id.includes('KeyValue.Switches.Label:0:alpha')).to.eql(true);
    expect(label.textContent).to.eql('Alpha label');
    expect(label.getAttribute('aria-disabled')).to.eql(null);
    expect(button.getAttribute('aria-label')).to.eql(null);
    expect(button.getAttribute('aria-labelledby')).to.eql(label.id);

    act(() => DomMock.Mouse.click(label));

    expect(events).to.eql(['alpha:0:false:true:click']);

    act(() => res.dispose());
    await Promise.resolve();
  });

  for (const outer of [undefined, 'click'] as const) {
    for (const inner of [undefined, 'click'] as const) {
      it(`${outer ?? 'default'}/${inner ?? 'default'}: only the inner switch owns its click`, async () => {
        const targets: t.KeyValue.Cursor.Target[] = [];
        const onToggle: t.KeyValueSwitches.Item.Toggle.Handler = (e) => {
          targets.push(e.command.payload.target);
        };
        const label = (
          <Switches.UI
            cursor={{ entry: inner, onChange() {} }}
            items={[{ id: 'inner', label: 'Inner', onToggle }]}
          />
        );
        using view = await TestReact.render(
          <Switches.UI
            cursor={{ entry: outer, onChange() {} }}
            items={[{ id: 'outer', label, onToggle }]}
          />,
        );
        const [button] = within(view.container).getAllByRole('switch');
        expect(button.getAttribute('aria-labelledby')).to.include(':inner');
        const click = (init: MouseEventInit) => {
          targets.length = 0;
          act(() => DomMock.Mouse.click(button, init));
          return targets.slice();
        };
        expect(click({ detail: 0 }), 'native activation').to.eql([{ path: ['inner'] }]);
        expect(click({ detail: 1 }), 'ordinary pointer').to.eql(inner ? [] : [{ path: ['inner'] }]);
        expect(click({ detail: 1, altKey: !inner }), 'pointer entry gesture').to.eql([]);
      });
    }
  }

  const entryCases = [
    ['click', undefined],
    ['option-click', undefined],
    ['retarget', 'first'],
    ['refocus', 'outer'],
  ] as const;
  for (const [gesture, current] of entryCases) {
    it(`${gesture}: a nested table without a cursor leaves the enclosing table alone`, async () => {
      const moves: t.KeyValue.Cursor.Change[] = [];
      const toggles: string[] = [];
      const label = (
        <>
          <KeyValue.UI items={[{ k: 'Read-only' }]} />
          <KeyValue.UI
            cursor={{ enabled: false }}
            items={[{ id: 'inner', k: 'Disabled cursor' }]}
          />
        </>
      );
      using view = await TestReact.render(
        <>
          <button type='button'>Before</button>
          <Switches.UI
            cursor={{
              entry: gesture === 'click' ? 'click' : undefined,
              model: current ? { current: { path: [current] } } : {},
              onChange: (e) => moves.push(e),
            }}
            items={[
              { id: 'first' },
              { id: 'outer', label, onToggle: (e) => toggles.push(e.item.id) },
            ]}
          />
        </>,
      );
      const ui = within(view.container);
      const before = ui.getByRole('button', { name: 'Before' });
      act(() => before.focus());
      for (const text of ['Read-only', 'Disabled cursor']) {
        const target = ui.getByText(text);
        act(() => DomMock.Mouse.click(target, { detail: 1, altKey: gesture === 'option-click' }));
        expect(moves, text).to.be.empty;
        expect(toggles, text).to.be.empty;
        expect(document.activeElement, text).to.equal(before);
      }
    });
  }

  it('yields to independent controls and prevented clicks', async () => {
    const targets: t.KeyValue.Cursor.Target[] = [];
    const activations: string[] = [];
    const label = (
      <>
        <button type='button' onClick={() => activations.push('button')}>Independent action</button>
        <button
          type='button'
          onClick={(e) => {
            e.preventDefault();
            activations.push('prevented button');
          }}
        >
          Prevented action
        </button>
        <span onClick={(e) => e.preventDefault()}>Handled text</span>
        <span>Ordinary label text</span>
      </>
    );
    using view = await TestReact.render(
      <Switches.UI
        cursor={{ onChange() {} }}
        items={[{ id: 'outer', label, onToggle: (e) => targets.push(e.command.payload.target) }]}
      />,
    );
    const content = within(view.container);
    for (const text of ['Independent action', 'Prevented action', 'Handled text']) {
      act(() => DomMock.Mouse.click(content.getByText(text), { detail: 1 }));
      expect(targets, text).to.be.empty;
    }
    expect(activations).to.eql(['button', 'prevented button']);

    act(() => DomMock.Mouse.click(content.getByText('Ordinary label text'), { detail: 1 }));
    expect(targets).to.eql([{ path: ['outer'] }]);
  });

  it('scopes label ids to rendered switch rows', async () => {
    const res = await TestReact.render(
      <>
        <Switches.UI
          items={[
            { id: 'same', value: false, onToggle: () => undefined },
            {
              id: 'group',
              kind: 'group',
              items: [{ id: 'same', value: true, onToggle: () => undefined }],
            },
          ]}
        />
        <Switches.UI items={[{ id: 'same', value: false, onToggle: () => undefined }]} />
      </>,
      { strict: false },
    );

    const labels = [
      ...res.container.querySelectorAll('[data-component="KeyValue.Switches.Label"]'),
    ] as HTMLElement[];
    const buttons = [
      ...res.container.querySelectorAll('button[role="switch"]'),
    ] as HTMLButtonElement[];
    const ids = labels.map((label) => label.id);

    expect(ids.length).to.eql(3);
    expect(new Set(ids).size).to.eql(ids.length);
    buttons.forEach((button, index) =>
      expect(button.getAttribute('aria-labelledby')).to.eql(ids[index])
    );

    act(() => res.dispose());
    await Promise.resolve();
  });

  it('names public conversion switches without unsafe DOM ids', async () => {
    const stringLabel = Switches.toItem({
      id: 'fallback-id',
      label: 'Fallback label',
      onToggle: () => undefined,
    });
    const nodeLabel = Switches.toItem({
      id: 'node-label-id',
      label: <span>Node label</span>,
      onToggle: () => undefined,
    });

    const res = await TestReact.render(
      <>
        {stringLabel.v}
        {nodeLabel.v}
      </>,
      { strict: false },
    );

    const buttons = [
      ...res.container.querySelectorAll('button[role="switch"]'),
    ] as HTMLButtonElement[];
    expect(buttons.length).to.eql(2);
    expect(buttons[0].getAttribute('aria-labelledby')).to.eql(null);
    expect(buttons[0].getAttribute('aria-label')).to.eql('Fallback label');
    expect(buttons[1].getAttribute('aria-labelledby')).to.eql(null);
    expect(buttons[1].getAttribute('aria-label')).to.eql('node-label-id');

    act(() => res.dispose());
    await Promise.resolve();
  });

  for (const convert of ['toItem', 'toItems'] as const) {
    it(`${convert} → extra options do not give a handlerless row a toggle`, async () => {
      const received: boolean[] = [];
      const options = { enabled: true, onToggle: (next: boolean) => received.push(next) };
      const row = { id: 'read-only', label: 'Read-only switch' };
      const items = convert === 'toItem'
        ? [KeyValue.Switches.toItem(row, options)]
        : KeyValue.Switches.toItems([row], options);
      using view = await TestReact.render(<KeyValue.UI items={items} />);
      const content = within(view.container);
      const label = content.getByText(row.label);
      const button = content.getByRole<HTMLButtonElement>('switch', { name: row.label });

      act(() => DomMock.Mouse.click(label, { detail: 1 }));
      act(() => button.click());

      expect(received).to.be.empty;
      expect(button.disabled).to.be.true;
      expect(label.getAttribute('aria-disabled')).to.equal('true');
    });
  }

  it('does not toggle disabled labels or rows without handlers', async () => {
    const events: string[] = [];
    const res = await TestReact.render(
      <Switches.UI
        items={[
          {
            id: 'disabled',
            value: false,
            enabled: false,
            onToggle: (e) => events.push(e.item.id),
          },
          { id: 'missing-handler', value: false },
        ]}
      />,
      { strict: false },
    );

    const labels = [
      ...res.container.querySelectorAll('[data-component="KeyValue.Switches.Label"]'),
    ] as HTMLElement[];
    expect(labels.length).to.eql(2);
    expect(labels[0].getAttribute('aria-disabled')).to.eql('true');
    expect(labels[1].getAttribute('aria-disabled')).to.eql('true');

    act(() => {
      DomMock.Mouse.click(labels[0]);
      DomMock.Mouse.click(labels[1]);
    });

    expect(events).to.eql([]);

    act(() => res.dispose());
    await Promise.resolve();
  });

  it('routes the value-side switch through the same row toggle action', async () => {
    const events: string[] = [];
    const res = await TestReact.render(
      <Switches.UI
        items={[
          {
            id: 'bravo',
            value: true,
            onToggle: (e) => {
              const type = e.source.kind === 'pointer' ? e.source.event.type : '';
              events.push(`${e.item.id}:${e.index}:${e.current}:${e.next}:${type}`);
            },
          },
        ]}
      />,
      { strict: false },
    );

    const button = res.container.querySelector('button[role="switch"]') as HTMLButtonElement;
    act(() => DomMock.Mouse.click(button));

    expect(events).to.eql(['bravo:0:true:false:click']);

    act(() => res.dispose());
    await Promise.resolve();
  });
});
