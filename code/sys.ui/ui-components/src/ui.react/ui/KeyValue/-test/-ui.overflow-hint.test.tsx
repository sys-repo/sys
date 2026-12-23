import { useState } from 'react';
import {
  act,
  afterAll,
  beforeAll,
  describe,
  DomMock,
  expect,
  it,
  type t,
  TestReact,
  within,
} from '../../../-test.ts';
import { KeyValue } from '../mod.ts';
import { currentBoundary, focusRoot, target } from './u.fixture.cursor.ts';
import { keydown } from './u.fixture.keyboard.ts';

function pointer(el: HTMLElement, type: 'pointerover' | 'pointerout', pointerType = 'mouse') {
  const { MouseEvent } = el.ownerDocument.defaultView!;
  const event = new MouseEvent(type, { bubbles: true });
  Object.defineProperty(event, 'pointerType', { value: pointerType });
  act(() => el.dispatchEvent(event));
}

function measureWidths(el: HTMLElement) {
  const widths = { client: 80, reads: 0 };
  Object.defineProperties(el, {
    scrollWidth: { get: () => (++widths.reads, 140) },
    clientWidth: { get: () => (++widths.reads, widths.client) },
  });
  return widths;
}

const plain = { id: 'plain', k: 'A long plain key', v: 123456789 };

describe('KeyValue.UI: plain text overflow hints', () => {
  DomMock.init({ beforeAll, afterAll });

  for (const kind of ['table', 'spaced'] as const) {
    it(`${kind}: clipped keys and values get a hint only while hovered`, async () => {
      using res = await TestReact.render(<KeyValue.UI layout={{ kind }} items={[plain]} />);
      const view = within(res.container);
      for (const cell of [view.getByText(plain.k), view.getByText(String(plain.v))]) {
        const widths = measureWidths(cell);
        pointer(cell, 'pointerover', 'touch');
        expect(widths.reads).to.equal(0);
        expect(cell.hasAttribute('title')).to.be.false;
        pointer(cell, 'pointerover');
        expect(cell.title).to.equal(cell.textContent);
        pointer(cell, 'pointerout');
        expect(cell.hasAttribute('title')).to.be.false;
        widths.client = 140;
        pointer(cell, 'pointerover');
        expect(cell.hasAttribute('title')).to.be.false;
        pointer(cell, 'pointerout');
        widths.client = 80;
        pointer(cell, 'pointerover', 'pen');
        expect(cell.title).to.equal(cell.textContent);
      }
    });

    it(`${kind}: disable truncation → clear the hint and stop measuring without remounting`, async () => {
      const { Host, update } = editable(kind);
      using res = await TestReact.render(<Host />);
      const root = focusRoot(res.container);
      const row = currentBoundary(root);
      const view = within(root);
      const cell = view.getByText('Original');
      const widths = measureWidths(cell);
      pointer(cell, 'pointerover');
      expect(cell.title).to.equal('Original');
      const reads = widths.reads;

      update({ value: 'Original', truncate: false });
      expect(view.getByText('Original')).to.equal(cell);
      expect(cell.hasAttribute('title')).to.be.false;
      pointer(cell, 'pointerout');
      pointer(cell, 'pointerover');
      expect(cell.hasAttribute('title')).to.be.false;
      expect(widths.reads).to.equal(reads);
      expect(document.activeElement).to.equal(root);
      expect(currentBoundary(root)).to.equal(row);
    });
  }

  it('links and rich children keep their own hints without measuring the cell', async () => {
    const items = [
      { k: 'Generated', v: 'Generated link', href: '#generated' },
      { k: 'Caller', v: <a href='#caller' title='Caller hint'>Caller link</a> },
      { k: 'Rich', v: <strong title='Rich hint'>Rich label</strong> },
    ];
    using res = await TestReact.render(<KeyValue.UI items={items} />);
    const view = within(res.container);
    const generated = view.getByRole('link', { name: 'Generated link' });
    const caller = view.getByRole('link', { name: 'Caller link' });
    const rich = view.getByText('Rich label');
    for (const child of [generated, caller, rich]) {
      const cell = child.parentElement!;
      const widths = measureWidths(cell);
      pointer(child, 'pointerover');
      expect(widths.reads).to.equal(0);
      expect(cell.hasAttribute('title')).to.be.false;
    }
    expect(caller.title).to.equal('Caller hint');
    expect(rich.title).to.equal('Rich hint');
  });

  it('enter and leave → do not overwrite or remove a foreign title', async () => {
    using res = await TestReact.render(<KeyValue.UI items={[plain]} />);
    const cell = within(res.container).getByText(plain.k);
    const widths = measureWidths(cell);
    cell.title = 'Host annotation';
    for (const pointerType of ['mouse', 'touch']) {
      pointer(cell, 'pointerover', pointerType);
      expect(cell.title).to.equal('Host annotation');
      pointer(cell, 'pointerout', pointerType);
      expect(cell.title).to.equal('Host annotation');
    }
    expect(widths.reads).to.equal(0);

    cell.removeAttribute('title');
    pointer(cell, 'pointerover');
    expect(cell.title).to.equal(cell.textContent);
    cell.title = 'Replacement annotation';
    pointer(cell, 'pointerout');
    expect(cell.title).to.equal('Replacement annotation');
  });

  it('text updates preserve host annotations before and during hover', async () => {
    const { Host, update } = editable();
    using res = await TestReact.render(<Host />);
    const view = within(res.container);
    const cell = view.getByText('Original');
    measureWidths(cell);
    cell.title = 'Original'; // Same text as a hint, but the host installed it.
    update({ value: 'New' });
    expect(view.getByText('New')).to.equal(cell);
    expect(cell.title).to.equal('Original');
    cell.removeAttribute('title');
    pointer(cell, 'pointerover');
    expect(cell.title).to.equal('New');
    cell.title = 'Replacement annotation';
    update({ value: 'Replacement' });
    expect(view.getByText('Replacement')).to.equal(cell);
    expect(cell.title).to.equal('Replacement annotation');
  });

  it('navigation preserves hints → text or link changes clear them without remounting', async () => {
    const { Host, update } = editable();
    using res = await TestReact.render(<Host />);
    const root = focusRoot(res.container);
    const row = currentBoundary(root);
    const view = within(root);
    const cell = view.getByText('Original');
    const widths = measureWidths(cell);
    pointer(cell, 'pointerover');
    expect(cell.title).to.equal('Original');
    const reads = widths.reads;
    keydown(root, 'ArrowDown');
    expect(currentBoundary(root)).not.to.equal(row);
    keydown(root, 'ArrowUp');
    expect(cell.title).to.equal('Original');
    expect(widths.reads).to.equal(reads);

    const cases: Input[] = [
      { value: 'Replacement' },
      { value: 'Original', href: '#converted' },
    ];
    for (const next of cases) {
      update({ value: 'Original' });
      pointer(cell, 'pointerover');
      expect(cell.title).to.equal('Original');
      const before = widths.reads;
      update(next);
      const rendered = view.getByText(next.value);
      expect(next.href ? rendered.parentElement : rendered).to.equal(cell);
      expect(cell.hasAttribute('title')).to.be.false;
      if (next.href) {
        pointer(rendered, 'pointerout');
        pointer(rendered, 'pointerover');
        expect(cell.hasAttribute('title')).to.be.false;
      }
      expect(widths.reads).to.equal(before);
      expect(document.activeElement).to.equal(root);
      expect(currentBoundary(root)).to.equal(row);
    }
  });
});

type Input = { value: string; truncate?: boolean; href?: string };

function editable(kind: t.KeyValue.Layout['kind'] = 'spaced') {
  let setInput!: (input: Input) => void;
  function Host() {
    const [{ value, truncate, href }, set] = useState<Input>({ value: 'Original' });
    const [model, setModel] = useState<t.KeyValue.Cursor.Model>({ current: target('editable') });
    setInput = set;
    return (
      <KeyValue.UI
        items={[{ id: 'editable', k: 'Key', v: value, href }, { id: 'other', k: 'Other' }]}
        layout={{ kind }}
        truncate={truncate}
        cursor={{ model, onChange: ({ next }) => setModel(next) }}
      />
    );
  }
  return { Host, update: (next: Input) => act(() => setInput(next)) };
}
