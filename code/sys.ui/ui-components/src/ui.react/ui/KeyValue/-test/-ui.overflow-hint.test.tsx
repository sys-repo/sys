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

const items: t.KeyValue.Item.Row[] = [
  { id: 'plain', k: 'A long plain key', v: 123456789 },
  { id: 'generated', k: 'Generated', v: 'Generated link', href: '#generated' },
  { id: 'caller', k: 'Caller', v: <a href='#caller' title='Caller hint'>Caller link</a> },
  { id: 'rich', k: 'Rich', v: <strong title='Rich hint'>Rich label</strong> },
];

describe('KeyValue.UI: plain text overflow hints', () => {
  DomMock.init({ beforeAll, afterAll });

  for (const kind of ['table', 'spaced'] as const) {
    it(`${kind}: enter a clipped key or value → hint only on measured plain text`, async () => {
      using res = await TestReact.render(<KeyValue.UI layout={{ kind }} items={items} />);
      const view = within(res.container);
      const key = view.getByText('A long plain key');
      const value = view.getByText('123456789');
      const keyWidth = measureWidths(key);
      const valueWidth = measureWidths(value);
      const generated = view.getByRole('link', { name: 'Generated link' });
      const caller = view.getByRole('link', { name: 'Caller link' });
      const rich = view.getByText('Rich label');
      const widths = [generated, caller, rich].map((el) => measureWidths(el.parentElement!));

      pointer(generated, 'pointerover');
      pointer(caller, 'pointerover');
      pointer(rich, 'pointerover');
      pointer(key, 'pointerover', 'touch');
      expect(caller.title).to.eql('Caller hint');
      expect(rich.title).to.eql('Rich hint');
      expect([keyWidth, valueWidth, ...widths].map(({ reads }) => reads)).to.eql([0, 0, 0, 0, 0]);
      expect(key.hasAttribute('title')).to.eql(false);
      expect(value.hasAttribute('title')).to.eql(false);

      for (const [cell, widths] of [[key, keyWidth], [value, valueWidth]] as const) {
        pointer(cell, 'pointerover');
        expect(cell.title).to.eql(cell.textContent);
        pointer(cell, 'pointerout');
        expect(cell.hasAttribute('title')).to.eql(false);
        widths.client = 140;
        pointer(cell, 'pointerover');
        expect(cell.hasAttribute('title')).to.eql(false);
        pointer(cell, 'pointerout');
        widths.client = 80;
        pointer(cell, 'pointerover', 'pen');
        expect(cell.title).to.eql(cell.textContent);
        expect(widths.reads).to.eql(6);
      }
    });

    it(`${kind}: replace unhovered text → keep a title the cell never installed`, async () => {
      let update!: (value: string) => void;
      function Host() {
        const [value, set] = useState('Old');
        update = set;
        return <KeyValue.UI layout={{ kind }} items={[{ id: 'row', k: 'Key', v: value }]} />;
      }
      using res = await TestReact.render(<Host />);
      const view = within(res.container);
      const cell = view.getByText('Old');
      cell.title = 'Old'; // Same text as a hint, but the host installed it.
      act(() => update('New'));
      expect(view.getByText('New')).to.equal(cell);
      expect(cell.title).to.eql('Old');
    });

    it(`${kind}: enter and leave → do not overwrite or remove a foreign title`, async () => {
      using res = await TestReact.render(<KeyValue.UI layout={{ kind }} items={items} />);
      const cell = within(res.container).getByText('A long plain key');
      const widths = measureWidths(cell);
      cell.title = 'Host annotation';
      for (const [client, pointerType] of [[80, 'mouse'], [140, 'mouse'], [80, 'touch']] as const) {
        widths.client = client;
        pointer(cell, 'pointerover', pointerType);
        expect(cell.title).to.eql('Host annotation');
        pointer(cell, 'pointerout', pointerType);
        expect(cell.title).to.eql('Host annotation');
      }
      expect(widths.reads).to.eql(0);

      cell.removeAttribute('title');
      pointer(cell, 'pointerover');
      expect(cell.title).to.eql(cell.textContent);
      cell.title = 'Replacement annotation';
      pointer(cell, 'pointerout');
      expect(cell.title).to.eql('Replacement annotation');
    });

    it(`${kind}: update a hovered cell → clear stale hints without remount or cursor loss`, async () => {
      const initial = 'Plain value';
      type Input = { value: string; truncate?: boolean; href?: string };
      let update!: (input: Input) => void;
      function Host() {
        const [{ value, truncate, href }, set] = useState<Input>({ value: initial });
        const [model, setModel] = useState<t.KeyValue.Cursor.Model>({
          current: target('editable'),
        });
        update = set;
        return (
          <KeyValue.UI
            layout={{ kind }}
            items={[{ id: 'editable', k: 'Key', v: value, href }, { id: 'other', k: 'Other' }]}
            truncate={truncate}
            cursor={{ model, onChange: ({ next }) => setModel(next) }}
          />
        );
      }
      using res = await TestReact.render(<Host />);
      const view = within(res.container);
      const root = focusRoot(res.container);
      const row = currentBoundary(root);
      const cell = view.getByText(initial);
      const widths = measureWidths(cell);
      pointer(cell, 'pointerover');
      expect(cell.title).to.eql(initial);
      const readsBeforeNavigation = widths.reads;
      keydown(root, 'ArrowDown');
      expect(currentBoundary(root)).not.to.equal(row);
      keydown(root, 'ArrowUp');
      expect(cell.title).to.eql(initial);
      expect(widths.reads).to.eql(readsBeforeNavigation);

      const cases: readonly Input[] = [
        { value: 'Replacement' },
        { value: initial, truncate: false },
        { value: initial, href: '#converted' },
      ];
      for (const next of cases) {
        act(() => update({ value: initial }));
        pointer(cell, 'pointerover');
        expect(cell.title).to.eql(initial);
        const before = widths.reads;
        act(() => update(next));
        expect(cell.hasAttribute('title')).to.eql(false);
        expect(widths.reads).to.eql(before);
        const rendered = view.getByText(next.value);
        expect(next.href ? rendered.parentElement : rendered).to.equal(cell);
        if (next.truncate === false || next.href) {
          pointer(rendered, 'pointerout');
          pointer(rendered, 'pointerover');
          expect(cell.hasAttribute('title')).to.eql(false);
          expect(widths.reads).to.eql(before);
        }
        expect(document.activeElement).to.equal(root);
        expect(currentBoundary(root)).to.equal(row);
      }

      act(() => update({ value: initial }));
      pointer(cell, 'pointerover');
      expect(cell.title).to.eql(initial);
      cell.title = 'Replacement annotation';
      act(() => update({ value: 'Replacement' }));
      expect(view.getByText('Replacement')).to.equal(cell);
      expect(cell.title).to.eql('Replacement annotation');
    });
  }
});
