import { afterEach, beforeEach, describe, DomMock, expect, it, TestReact } from '../../../-test.ts';
import { D as ChipD } from '../../Chip/common.ts';
import { D as ProseMarkdownD } from '../../Prose.Markdown/common.ts';
import { CursorHelp } from '../-spec/-ui.CursorHelp.tsx';

describe('KeyValue CursorHelp', () => {
  DomMock.init({ beforeEach, afterEach });

  it('shows row navigation and host gestures as inline chips in Dev.Help.Markdown', async () => {
    const extra = { gesture: 'Option + Enter', text: 'inserts an hr after current.' };
    using res = await TestReact.render(<CursorHelp extraSteps={[extra]} />, { strict: false });
    const root = res.container.querySelector(`[data-component="${ProseMarkdownD.displayName}"]`);
    expect(root).not.to.be.null;
    const style = res.container.ownerDocument.defaultView!.getComputedStyle(root!);
    expect(style.fontSize).to.equal('12px');
    expect(style.lineHeight).to.equal('1.45');

    expect([...root!.querySelectorAll('strong')].map((el) => el.textContent)).to.eql([
      'While browsing:',
      'On a control',
    ]);
    const listItems = [...root!.querySelectorAll('li')];
    const chip = `[data-component="${ChipD.displayName}"]`;
    expect(listItems.map((el) => el.querySelector(chip)?.textContent)).to.eql([
      '↑/↓',
      'Option + ↑/↓',
      'Home/End · Command/Ctrl + ↑/↓',
      'Enter',
      'Esc',
      'Tab',
      'Shift+Tab',
      extra.gesture,
    ]);
    expect(listItems.at(-1)?.textContent).to.include(extra.text);
  });
});
