import { Dev } from '@sys/ui-components/react/dev';
import {
  act,
  afterAll,
  beforeAll,
  describe,
  DomMock,
  expect,
  expectTypeOf,
  it,
  TestReact,
} from '../../-test.ts';
import { Is, Style, type t } from '../common.ts';

describe('@sys/ui-components/react/dev: Dev.Caption', () => {
  DomMock.init({ beforeAll, afterAll });

  it('renders muted caption content without adding semantics or spacing', async () => {
    expectTypeOf(Dev.Caption).toEqualTypeOf<t.FC<t.Dev.Caption.Props>>();
    const res = await TestReact.render(
      <>
        <Dev.Caption>
          Saved <strong>locally</strong>
        </Dev.Caption>
        <Dev.Caption style={{ fontSize: 16 }}>Larger text</Dev.Caption>
      </>,
    );
    try {
      const [caption, larger] = res.container.children;
      expect(caption.tagName).to.eql('DIV');
      expect(caption.hasAttribute('role')).to.eql(false);
      expect(caption.hasAttribute('aria-hidden')).to.eql(false);
      expect(caption.textContent).to.eql('Saved locally');
      expect(caption.firstElementChild?.tagName).to.eql('STRONG');
      expect(declarations(caption)).to.eql({ fontSize: 12, opacity: 0.3 });
      expect(declarations(larger).fontSize).to.eql(16);
    } finally {
      act(() => res.dispose());
    }
  });

  it('debug panel caption → keeps caption styling and adds overridable group margins', async () => {
    using res = await TestReact.render(
      <>
        <Dev.Caption>Plain caption</Dev.Caption>
        <Dev.DebugPanel.Caption>Reference size</Dev.DebugPanel.Caption>
        <Dev.DebugPanel.Caption style={{ marginTop: 0 }}>Adjacent group</Dev.DebugPanel.Caption>
      </>,
    );
    const [plain, group, adjacent] = res.container.children;
    expect(group.textContent).to.eql('Reference size');
    expect(declarations(group)).to.eql({ ...declarations(plain), marginTop: 12, marginBottom: 4 });
    expect(declarations(adjacent)).to.include({ marginTop: 0, marginBottom: 4 });
  });
});

function declarations(el: Element) {
  const rule = Style.Dom.stylesheet().rules.items.find((e) => e.selector === `.${el.className}`);
  if (Is.nil(rule)) throw new Error('Missing caption style');
  return rule.style;
}
