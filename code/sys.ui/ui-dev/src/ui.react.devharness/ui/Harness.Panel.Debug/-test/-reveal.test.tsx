import { TestReact, within } from '@sys/ui-react/testing/server';
import { frame } from 'motion/react';
import { useState } from 'react';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  DomMock,
  expect,
  it,
  type t,
  TestSample,
} from '../../../-test.ts';
import { D as HarnessDefaults } from '../../Harness/common.ts';
import { D } from '../common.ts';
import { DebugPanel } from '../mod.ts';

const panelSelector = `[data-component="${D.displayName}"]`;
const gripSelector = 'button[aria-label="DEBUG panel"]';

async function sample() {
  const result = await TestSample.context();
  // Initialize the controller before its first debounced flush can reset the fixture's props.
  await result.events.ctx.get();
  const { context, ctx, instance } = result;
  const width = (value: number | null) =>
    TestReact.act(async () => {
      ctx.debug.width(value);
      await context.flush();
    });
  function show(row = <input defaultValue='original' />) {
    ctx.debug.row(row);
    return width(400);
  }
  return { context, instance, show, width };
}

function pointerClick(target: Element) {
  DomMock.Mouse.click(target, { detail: 1 });
}

function leave(from: Element, relatedTarget: Element, pointerType = 'mouse') {
  const win = from.ownerDocument.defaultView!;
  const init = { bubbles: true, pointerType, relatedTarget };
  from.dispatchEvent(new win.PointerEvent('pointerout', init));
}

function Fixture({ instance }: { instance: t.DevInstance }) {
  const [root, ref] = useState<HTMLDivElement | null>(null);
  const [narrow, setNarrow] = useState(true);
  return (
    <div ref={ref} data-component={HarnessDefaults.displayName} tabIndex={-1}>
      <button type='button' onClick={() => setNarrow(!narrow)}>Resize</button>
      <textarea aria-label='Subject editor' />
      {root && <DebugPanel harness={root} instance={instance} narrow={narrow} />}
    </div>
  );
}

describe('DevHarness DEBUG edge reveal', () => {
  // Keep generated CSS rules and their document together across renders.
  DomMock.init({ beforeAll, afterAll });

  // Exercise immediate endpoints and input routing independently of the animation clock.
  let restoreMedia: () => void;
  beforeEach(() => {
    const win = document.defaultView!;
    const match = win.matchMedia;
    win.matchMedia = (query) => {
      const media = match.call(win, query);
      if (query.includes('prefers-reduced-motion')) {
        Object.defineProperty(media, 'matches', { value: query.includes(': reduce)') });
      }
      return media;
    };
    restoreMedia = () => (win.matchMedia = match);
  });
  afterEach(() => restoreMedia());

  it('reduced motion: immediate reveal → dock replaces elevation with a divider', async () => {
    const { context, instance, show } = await sample();
    using _context = context;
    using view = await TestReact.render(<Fixture instance={instance} />);
    await show();
    const { container } = view;
    const grip = container.querySelector<HTMLButtonElement>(gripSelector)!;
    const panel = container.querySelector(panelSelector)!;
    const win = container.ownerDocument.defaultView!;
    const edge = container.querySelector(`[data-component="${D.displayName}.Edge"]`)!;
    const presentation = () => ({
      opacity: win.getComputedStyle(panel).opacity,
      elevated: win.getComputedStyle(edge).filter.includes('drop-shadow('),
      divider: !['', 'none'].includes(win.getComputedStyle(edge.parentElement!).boxShadow),
    });

    expect(grip.getAttribute('aria-controls')).to.eql(panel.id);
    expect(presentation()).to.eql({ opacity: '0', elevated: true, divider: false });
    await TestReact.act(() => grip.click());
    expect(presentation()).to.eql({ opacity: '1', elevated: true, divider: false });
    await TestReact.act(() => within(container).getByText('Resize').click());
    expect(presentation()).to.eql({ opacity: '1', elevated: false, divider: true });
  });

  it('mouse roll-off reverses a moving drawer without replacing its content', async () => {
    restoreMedia();
    const { context, instance, show } = await sample();
    using _context = context;
    using view = await TestReact.render(<Fixture instance={instance} />);
    await show();
    const { container } = view;
    const grip = container.querySelector<HTMLButtonElement>(gripSelector)!;
    const panel = container.querySelector<HTMLElement>(panelSelector)!;
    const surface = panel.parentElement!;
    const outside = within(container).getByText('Resize');
    const original = within(container).getByDisplayValue('original');
    const closed = surface.style.transform;
    let reversed = false;
    const deadline = performance.now() + 2000;
    const settled = Promise.withResolvers<void>();
    const inspect = () => {
      const opacity = Number(panel.style.opacity);
      if (!reversed && opacity > 0 && opacity < 1 && surface.style.transform !== closed) {
        reversed = true;
        TestReact.act(() => leave(surface, outside));
      }
      if (reversed && surface.style.transform === closed) return settled.resolve();
      if (performance.now() >= deadline) {
        return settled.reject(new Error(`Drawer did not settle: ${surface.style.transform}`));
      }
      frame.postRender(inspect);
    };
    frame.postRender(inspect);
    TestReact.act(() => pointerClick(grip));
    await settled.promise;
    expect(grip.getAttribute('aria-expanded')).to.eql('false');
    expect(panel.style.opacity).to.eql('0');
    expect(container.querySelector('input')).to.equal(original);
  });

  it('retains controls through reveal, docking and zero width; null deliberately unmounts', async () => {
    const { context, instance, show, width } = await sample();
    using _context = context;
    using view = await TestReact.render(<Fixture instance={instance} />);
    await show();
    const { container } = view;
    const doc = container.ownerDocument;
    const input = () => container.querySelector('input')!;
    const grip = () => container.querySelector<HTMLButtonElement>(gripSelector);
    const resize = within(container).getByText('Resize');
    const root = resize.parentElement!;
    const original = input();
    expect(container.querySelector(panelSelector)?.hasAttribute('inert')).to.eql(true);
    await TestReact.act(() => grip()?.click());
    expect(grip()?.getAttribute('aria-expanded')).to.eql('true');
    expect(container.querySelector(panelSelector)?.hasAttribute('inert')).to.eql(false);
    original.value = 'edited';
    await TestReact.act(() => original.focus());
    await TestReact.act(() => resize.click());
    expect(grip()).to.eql(null);
    expect(input()).to.equal(original);
    expect(doc.activeElement).to.equal(original);
    await TestReact.act(() => resize.click());
    expect(grip()?.getAttribute('aria-expanded')).to.eql('false');
    expect(doc.activeElement).to.equal(grip());
    expect(input().value).to.eql('edited');
    await width(0);
    expect(doc.activeElement).to.equal(root);
    expect(grip()).to.eql(null);
    expect(input()).to.equal(original);
    await width(null);
    expect(input()).to.eql(null);
    await width(400);
    expect(grip()?.getAttribute('aria-expanded')).to.eql('false');
    expect(input().value).to.eql('original');
  });

  it('claims one physical Escape press before the SPEC and passes unowned presses through', async () => {
    const { context, instance, show } = await sample();
    using _context = context;
    using view = await TestReact.render(<Fixture instance={instance} />);
    await show();
    const { container } = view;
    const control = container.querySelector('input')!;
    const grip = container.querySelector<HTMLButtonElement>(gripSelector)!;
    const doc = container.ownerDocument;
    const win = doc.defaultView!;
    const calls: string[] = [];
    const spec = (e: KeyboardEvent) => calls.push(e.type);
    const key = (target: Element, type: string, options?: KeyboardEventInit) => {
      const init = { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true, ...options };
      target.dispatchEvent(new win.KeyboardEvent(type, init));
    };

    doc.addEventListener('keydown', spec, true);
    doc.addEventListener('keyup', spec, true);
    try {
      await TestReact.act(() => {
        grip.focus();
        grip.click();
      });
      expect(doc.activeElement).to.equal(grip);
      expect(grip.tabIndex).to.eql(-1);
      expect(grip.getAttribute('aria-disabled')).to.eql('true');
      await TestReact.act(() => control.focus());
      await TestReact.act(() => key(control, 'keydown', { metaKey: true }));
      expect(grip.getAttribute('aria-expanded')).to.eql('true');
      expect(calls.splice(0)).to.eql(['keydown']);

      await TestReact.act(() => key(control, 'keydown'));
      expect(doc.activeElement).to.equal(grip);
      expect(grip.getAttribute('aria-expanded')).to.eql('false');
      expect(grip.tabIndex).to.eql(0);
      expect(grip.getAttribute('aria-disabled')).to.eql(null);
      key(grip, 'keydown', { repeat: true });
      key(grip, 'keydown', { repeat: true });
      key(grip, 'keyup');
      expect(calls).to.eql([]);
      key(grip, 'keydown');
      key(grip, 'keyup');
      expect(calls.splice(0)).to.eql(['keydown', 'keyup']);

      await TestReact.act(() => grip.click());
      await TestReact.act(() => key(grip, 'keydown'));
      win.dispatchEvent(new win.Event('blur'));
      key(grip, 'keydown');
      expect(calls).to.eql(['keydown']);
    } finally {
      doc.removeEventListener('keydown', spec, true);
      doc.removeEventListener('keyup', spec, true);
    }
  });

  it('routes Escape only to the revealed panel of the nearest harness', async () => {
    const outer = await sample();
    const inner = await sample();
    using _outer = outer.context;
    using _inner = inner.context;
    using view = await TestReact.render(<Fixture instance={outer.instance} />);
    await outer.show(<Fixture instance={inner.instance} />);
    await inner.show();
    const [outerGrip, innerGrip] = view.container.querySelectorAll<HTMLButtonElement>(gripSelector);
    const doc = view.container.ownerDocument;
    const win = doc.defaultView!;
    const press = (target: Element) => {
      const init = { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true };
      target.dispatchEvent(new win.KeyboardEvent('keydown', init));
      (doc.activeElement ?? target).dispatchEvent(new win.KeyboardEvent('keyup', init));
    };
    await TestReact.act(() => outerGrip.click());
    await TestReact.act(() => {
      innerGrip.focus();
      press(innerGrip);
    });
    expect(outerGrip.getAttribute('aria-expanded')).to.eql('true');
    await TestReact.act(() => innerGrip.click());
    await TestReact.act(() => press(innerGrip));
    expect(innerGrip.getAttribute('aria-expanded')).to.eql('false');
    expect(outerGrip.getAttribute('aria-expanded')).to.eql('true');
    expect(doc.activeElement).to.equal(innerGrip);
  });

  it('an internal press can blur an editor before click without dismissing DEBUG', async () => {
    const { context, instance, show, width } = await sample();
    using _context = context;
    using view = await TestReact.render(<Fixture instance={instance} />);
    let clicks = 0;
    await show(
      <div>
        <input />
        <div onClick={() => clicks++}>Rename</div>
      </div>,
    );
    const { container } = view;
    const doc = container.ownerDocument;
    const win = doc.defaultView!;
    const grip = container.querySelector<HTMLButtonElement>(gripSelector)!;
    const input = container.querySelector('input')!;
    const action = within(container).getByText('Rename');
    await TestReact.act(() => grip.click());
    await TestReact.act(() => input.focus());
    // Model the browser's null-destination blur between press and activation.
    const press = (type: string) => {
      action.dispatchEvent(new win.PointerEvent(type, { bubbles: true, pointerType: 'mouse' }));
    };
    await TestReact.act(() => press('pointerdown'));
    await TestReact.act(() => input.blur());
    expect(grip.getAttribute('aria-expanded')).to.eql('true');
    expect(action.closest('[inert]')).to.eql(null);
    await TestReact.act(() => press('pointerup'));
    await TestReact.act(() => action.click());
    expect(clicks).to.eql(1);

    await TestReact.act(() => input.focus());
    await TestReact.act(() => input.blur());
    expect(grip.getAttribute('aria-expanded')).to.eql('false');
    await width(0);
    expect(doc.activeElement).to.equal(doc.body);
  });

  it('hands the grip area to DEBUG until mouse roll-off', async () => {
    const { context, instance, show } = await sample();
    using _context = context;
    using view = await TestReact.render(<Fixture instance={instance} />);
    await show();
    const { container } = view;
    const win = container.ownerDocument.defaultView!;
    const grip = container.querySelector<HTMLButtonElement>(gripSelector)!;
    const edge = container.querySelector<HTMLElement>(`[data-component="${D.displayName}.Edge"]`)!;
    const outside = within(container).getByText('Resize');
    const pointerEvents = (el: Element) => win.getComputedStyle(el).pointerEvents;

    expect(pointerEvents(grip)).to.eql('auto');
    await TestReact.act(() => pointerClick(grip));
    expect(pointerEvents(grip)).to.eql('none');
    expect(pointerEvents(edge)).to.eql('auto');
    await TestReact.act(() => pointerClick(edge));
    expect(grip.getAttribute('aria-expanded')).to.eql('true');
    await TestReact.act(() => leave(edge, outside));
    expect(grip.getAttribute('aria-expanded')).to.eql('false');
    expect(pointerEvents(grip)).to.eql('auto');
  });

  it('mouse use after editing restores roll-off dismissal', async () => {
    const { context, instance, show } = await sample();
    using _context = context;
    using view = await TestReact.render(<Fixture instance={instance} />);
    await show(
      <div>
        <input />
        <button type='button'>Apply</button>
      </div>,
    );
    const { container } = view;
    const doc = container.ownerDocument;
    const win = doc.defaultView!;
    const grip = container.querySelector<HTMLButtonElement>(gripSelector)!;
    const input = container.querySelector('input')!;
    const apply = within(container).getByText('Apply');
    const outside = within(container).getByText('Resize');

    await TestReact.act(() => pointerClick(grip));
    await TestReact.act(() => {
      input.focus();
      input.dispatchEvent(DomMock.Keyboard.keydownEvent('a'));
    });
    await TestReact.act(() => leave(input, outside));
    expect(grip.getAttribute('aria-expanded')).to.eql('true');

    await TestReact.act(() => {
      const init = { bubbles: true, pointerType: 'mouse' };
      apply.dispatchEvent(new win.PointerEvent('pointerdown', init));
      apply.focus();
      apply.dispatchEvent(new win.PointerEvent('pointerup', init));
      pointerClick(apply);
    });
    expect(doc.activeElement).to.equal(apply);
    expect(grip.getAttribute('aria-expanded')).to.eql('true');
    await TestReact.act(() => leave(apply, outside));
    expect(grip.getAttribute('aria-expanded')).to.eql('false');
    expect(doc.activeElement).to.equal(grip);
  });

  it('touch and pen can dismiss outside DEBUG without a hidden close target', async () => {
    const { context, instance, show } = await sample();
    using _context = context;
    using view = await TestReact.render(<Fixture instance={instance} />);
    await show();
    const { container } = view;
    const win = container.ownerDocument.defaultView!;
    const grip = container.querySelector<HTMLButtonElement>(gripSelector)!;
    const panel = container.querySelector(panelSelector)!;
    const outside = within(container).getByText('Resize');
    for (const pointerType of ['touch', 'pen']) {
      const press = (el: Element) => {
        el.dispatchEvent(new win.PointerEvent('pointerdown', { bubbles: true, pointerType }));
      };
      await TestReact.act(() => pointerClick(grip));
      await TestReact.act(() => press(panel));
      expect(grip.getAttribute('aria-expanded')).to.eql('true');
      await TestReact.act(() => press(outside));
      expect(grip.getAttribute('aria-expanded')).to.eql('false');
    }
  });

  it('dismisses on mouse leave but protects editing and ignores touch leave', async () => {
    const { context, instance, show } = await sample();
    using _context = context;
    using view = await TestReact.render(<Fixture instance={instance} />);
    await show();
    const { container } = view;
    const outside = within(container).getByText('Resize');
    const grip = container.querySelector<HTMLButtonElement>(gripSelector)!;
    const input = container.querySelector('input')!;

    await TestReact.act(() => {
      grip.focus();
      pointerClick(grip);
    });
    await TestReact.act(() => leave(input, outside, 'touch'));
    expect(grip.getAttribute('aria-expanded')).to.eql('true');
    await TestReact.act(() => leave(input, outside));
    expect(grip.getAttribute('aria-expanded')).to.eql('false');

    // A pointer click can leave focus in the subject (e.g. Safari buttons).
    const editor = container.querySelector('textarea')!;
    await TestReact.act(() => editor.focus());
    await TestReact.act(() => pointerClick(grip));
    await TestReact.act(() => leave(input, outside));
    expect(grip.getAttribute('aria-expanded')).to.eql('false');
    expect(container.ownerDocument.activeElement).to.equal(editor);

    await TestReact.act(() => pointerClick(grip));
    await TestReact.act(() => input.focus());
    expect(container.ownerDocument.activeElement).to.equal(input);
    await TestReact.act(() => leave(input, outside));
    expect(grip.getAttribute('aria-expanded')).to.eql('true');
    await TestReact.act(() => outside.focus());
    expect(grip.getAttribute('aria-expanded')).to.eql('false');
    expect(container.ownerDocument.activeElement).to.equal(outside);
  });
});
