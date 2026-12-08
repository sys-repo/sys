import React from 'react';
import { afterAll, beforeAll, describe, DomMock, expect, it, TestReact } from '../../../-test.ts';
import { Color, Is, Style, type t } from '../common.ts';
import { BulletList } from '../mod.ts';

describe('BulletList controlled selection', () => {
  DomMock.init({ beforeAll, afterAll });

  it('activation reports intent → caller selection sets pressed state and marker fill', async () => {
    const events: string[] = [];
    let select!: (value: t.BulletList.Selected | undefined) => void;
    function Host() {
      const [selected, setSelected] = React.useState<t.BulletList.Selected | undefined>([]);
      select = setSelected;
      return (
        <BulletList.UI
          theme='Dark'
          items={[{ id: 'a' }, { id: '', label: 'Empty ID' }]}
          selected={selected}
          onActivate={({ id }) => events.push(id)}
        />
      );
    }
    using view = await TestReact.render(<Host />);
    const [a, empty] = view.container.querySelectorAll<HTMLElement>('[role="button"]');
    const theme = Color.theme('Dark');
    const inactive = { pressed: 'false', fill: theme.bg };
    const active = { pressed: 'true', fill: Color.BLUE };

    React.act(() => empty.click());
    expect(events).to.eql(['']);
    expect(marker(empty)).to.eql(inactive);

    React.act(() => select(''));
    expect([marker(a), marker(empty)]).to.eql([inactive, active]);

    React.act(() => select(['another-id', 'a']));
    expect([marker(a), marker(empty)]).to.eql([active, inactive]);

    React.act(() => select(undefined));
    React.act(() => a.click());
    expect(events).to.eql(['', 'a']);
    expect(marker(a)).to.eql({ pressed: null, fill: Color.alpha(theme.fg, 0.16) });
  });

  it('activity on an unselected action → halo paint without changing selection or activation', async () => {
    const events: string[] = [];
    using view = await TestReact.render(
      <BulletList.UI
        theme='Dark'
        items={[
          { id: 'idle' },
          { id: 'working', halo: { mode: 'spin', trackColor: Color.YELLOW } },
        ]}
        selected='idle'
        onActivate={({ id }) => events.push(id)}
      />,
    );
    const [idle, working] = view.container.querySelectorAll<HTMLElement>('[role="button"]');
    expect(idle.querySelector('svg')).to.eql(null);
    const halo = working.querySelector('svg[aria-hidden="true"]')!;
    const track = halo.querySelector('[data-part="track"]');
    expect(track?.getAttribute('stroke')).to.eql(Color.YELLOW);
    expect(track?.getAttribute('stroke-width')).to.eql('2');
    expect(halo.querySelector('[data-part="arc"]')).to.exist;
    expect(halo.ownerDocument.defaultView!.getComputedStyle(halo).position).to.eql('absolute');
    React.act(() => working.click());
    expect(events).to.eql(['working']);
    expect(marker(idle)).to.eql({ pressed: 'true', fill: Color.BLUE });
    expect(marker(working)).to.eql({ pressed: 'false', fill: Color.theme('Dark').bg });
  });

  it('mixed list → content retains its own interaction outside row buttons', async () => {
    const events: string[] = [];
    using view = await TestReact.render(
      <BulletList.UI
        items={[
          { id: 'run' },
          { kind: 'content', key: 'help', render: () => <a href='#help'>Help</a> },
        ]}
        onActivate={({ id }) => events.push(id)}
      />,
    );
    const list = view.container.querySelector('ul[role="list"]')!;
    expect([...list.children].map((cell) => cell.tagName)).to.eql(['LI', 'LI']);
    const [action, content] = list.children;
    const button = action.querySelector<HTMLElement>('[role="button"]')!;
    const link = content.querySelector('a')!;
    expect(link.closest('[role="button"]')).to.eql(null);
    React.act(() => link.click());
    React.act(() => button.click());
    expect(events).to.eql(['run']);
  });
});

/** Compare the action's accessible state with its emitted fill, not mock browser geometry. */
function marker(button: HTMLElement) {
  const body = button.querySelector('[aria-hidden="true"] > div > div')!;
  const rule = Style.Dom.stylesheet().rules.items.find(({ selector }) => {
    return selector === `.${body.className}`;
  });
  if (Is.nil(rule)) throw new Error(`Missing marker paint: ${body.className}`);
  return { pressed: button.getAttribute('aria-pressed'), fill: rule.style.backgroundColor };
}
