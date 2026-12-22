import {
  act,
  afterEach,
  beforeEach,
  describe,
  DomMock,
  expect,
  it,
  TestReact,
} from '../../../-test.ts';
import { D as ChipD } from '../../Chip/common.ts';
import { D as ProseMarkdownD } from '../../Prose.Markdown/common.ts';
import { CursorHelp } from '../-spec/-ui.CursorHelp.tsx';
import { type t, UserAgent } from '../common.ts';
import { KeyValue } from '../mod.ts';
import { focusRoot, row, target } from './u.fixture.cursor.ts';
import { keydown } from './u.fixture.keyboard.ts';

const items: t.KeyValue.Item[] = [
  row('a'),
  { kind: 'hr', id: 'rule' },
  { kind: 'group', id: 'g', items: [row('b'), row('c')] },
];

describe('KeyValue CursorHelp', () => {
  DomMock.init({ beforeEach, afterEach });

  it('shows row navigation and host gestures as inline chips in Dev.Help.Markdown', async () => {
    const extra = { gesture: 'Space', text: 'toggles the current switch.' };
    using res = await TestReact.render(<CursorHelp items={items} extraSteps={[extra]} />, {
      strict: false,
    });
    const root = res.container.querySelector(`[data-component="${ProseMarkdownD.displayName}"]`);
    expect(root).not.to.be.null;
    const style = res.container.ownerDocument.defaultView!.getComputedStyle(root!);
    expect(style.fontSize).to.equal('12px');
    expect(style.lineHeight).to.equal('1.45');

    expect([...root!.querySelectorAll('strong')].map((el) => el.textContent)).to.eql([
      'While browsing:',
      'On a control',
    ]);
    expect(gestures(root!)).to.eql([
      '↑/↓',
      'PageUp/PageDown',
      `Home/End · ${UserAgent.current.is.apple ? 'Command' : 'Ctrl'} + ↑/↓`,
      'Enter',
      'Esc',
      'Tab',
      'Shift+Tab',
      extra.gesture,
    ]);
    expect(root!.querySelector('li:last-child')?.textContent).to.include(extra.text);
  });

  it('does not advertise parent movement or block paging inside an undivided group', async () => {
    using view = await TestReact.render(
      <CursorHelp items={items} current={target('g', 'b')} reorder />,
    );
    const labels = gestures(view.container);
    expect(labels).to.include('↑/↓');
    expect(labels).not.to.include(`${UserAgent.current.is.apple ? 'Option' : 'Alt'} + ↑/↓`);
    expect(labels).not.to.include('PageUp/PageDown');
  });

  for (const apple of [true, false]) {
    const option = apple ? 'Option' : 'Alt';
    const command = apple ? 'Command' : 'Ctrl';
    it(`${option} moves the item, ${command} moves the cursor, as labelled`, async () => {
      const original = Object.getOwnPropertyDescriptor(UserAgent, 'current')!;
      const ua = UserAgent.current;
      Object.defineProperty(UserAgent, 'current', { value: { ...ua, is: { ...ua.is, apple } } });
      try {
        const current = target('a');
        const actions: string[] = [];
        const cursor: t.KeyValue.Cursor.Props = {
          model: { current },
          onChange: (e) => actions.push(e.command.name),
        };
        const reorder = { onChange: () => actions.push('reorder') };
        using view = await TestReact.render(
          <>
            <CursorHelp items={items} current={current} reorder />
            <KeyValue.UI items={items} cursor={cursor} reorder={reorder} />
          </>,
        );
        const labels = gestures(view.container);
        expect(labels).to.include(`${option} + ↑/↓`);
        expect(labels).to.include(`Home/End · ${command} + ↑/↓`);
        const root = focusRoot(view.container);
        pressMoveDown(root, { altGraph: apple });
        expect(actions).to.eql(['reorder']);
        keydown(root, 'ArrowDown', { metaKey: apple, ctrlKey: !apple });
        expect(actions).to.eql(['reorder', 'cursor:last']);
      } finally {
        Object.defineProperty(UserAgent, 'current', original);
      }
    });
  }
});

/** Option may also report AltGraph. Supply the platform behavior, not DomMock's default. */
function pressMoveDown(root: HTMLElement, options: { altGraph: boolean }) {
  const init = { altKey: true, bubbles: true, cancelable: true };
  const event = DomMock.Keyboard.keydownEvent('ArrowDown', init);
  const modifier = event.getModifierState.bind(event);
  event.getModifierState = (key) => key === 'AltGraph' ? options.altGraph : modifier(key);
  act(() => root.dispatchEvent(event));
}

function gestures(container: Element) {
  const chip = `[data-component="${ChipD.displayName}"]`;
  return [...container.querySelectorAll('li')].map((item) => item.querySelector(chip)?.textContent);
}
