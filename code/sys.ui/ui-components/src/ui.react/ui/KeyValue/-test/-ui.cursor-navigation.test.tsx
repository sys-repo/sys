import React from 'react';

import {
  act,
  afterEach,
  beforeEach,
  describe,
  DomMock,
  expect,
  it,
  Schedule,
  type t,
  TestReact,
  UserAgent,
} from '../../../-test.ts';
import {
  currentBoundary,
  currentCells,
  currentSelector,
  entryChange,
  firstBoundary,
  firstChild,
  navigationChange,
  row,
  selectElement,
  target,
  visibleBackground,
} from './u.fixture.cursor.ts';
import { keydown } from './u.fixture.keyboard.ts';
import { Style } from '../common.ts';
import { KeyValue } from '../mod.ts';

const items: t.KeyValue.Item[] = [
  { k: 'Not addressable' },
  {
    id: 'group',
    kind: 'group',
    items: [
      row('bravo.one'),
      {
        id: 'group.two',
        kind: 'group',
        items: [row('two.a'), row('two.b')],
      },
    ],
  },
  row('charlie'),
];

describe('KeyValue.UI: cursor navigation', () => {
  DomMock.init({ beforeEach, afterEach });

  describe('shared cursor focus', () => {
    for (const mode of ['static', 'reorder'] as const) {
      it(`keeps the root outline when the current row belongs to another table (${mode})`, async () => {
        const changes: t.KeyValue.Cursor.Change[] = [];
        const cursor: t.KeyValue.Cursor.Props = {
          model: { current: target('status') },
          arrival: false,
          onChange: (e) => changes.push(e),
        };
        const reorder = mode === 'reorder' ? { onChange() {} } : undefined;
        const res = await TestReact.render(
          <>
            <KeyValue.UI
              items={[{ ...row('name'), v: <KeyValue.ActionButton label='Save' /> }]}
              cursor={cursor}
              reorder={reorder}
            />
            <KeyValue.UI items={[row('status')]} cursor={cursor} reorder={reorder} />
          </>,
          { strict: false },
        );
        try {
          const first = firstChild(res.container);
          const second = first.nextElementSibling as HTMLElement;
          const action = selectElement(first, '[role="button"]');
          expect(first.tabIndex).to.eql(0);
          expect(second.tabIndex).to.eql(0);
          act(() => first.focus());
          expect(document.activeElement).to.equal(first);
          expect(first.querySelector(currentSelector)).to.eql(null);
          expect(hasSettledFocusOutline(first)).to.eql(true);

          act(() => action.focus());
          expect(document.activeElement).to.equal(action);
          expect(hasSettledFocusOutline(action)).to.eql(true);

          act(() => second.focus());
          expect(document.activeElement).to.equal(second);
          expect(currentBoundary(second).textContent).to.include('status');
          expect(hasSettledFocusOutline(second)).to.eql(false);
          expect(changes).to.eql([]);
        } finally {
          act(() => res.dispose());
          await Schedule.micro();
        }
      });
    }
  });

  describe('entry and sibling movement', () => {
    for (const mode of ['static', 'reorder'] as const) {
      it(`browses from a focused root before and after the host clears the cursor (${mode})`, async () => {
        const changes: t.KeyValue.Cursor.Change[] = [];
        const rows = [{ k: 'no ID' }, row('alpha'), row('bravo'), { k: 'no ID here either' }];
        const reorder = mode === 'reorder'
          ? { getItemId: (_item: t.KeyValue.Item, index: number) => String(index), onChange() {} }
          : undefined;
        let clear: () => void = () => undefined;
        const Probe = () => {
          const [model, setModel] = React.useState<t.KeyValue.Cursor.Model>({});
          clear = () => setModel({});
          return (
            <KeyValue.UI
              items={rows}
              reorder={reorder}
              cursor={{
                model,
                onChange(e) {
                  changes.push(e);
                  setModel(e.next);
                },
              }}
            />
          );
        };
        const res = await TestReact.render(<Probe />, { strict: false });
        const root = firstChild(res.container);
        act(() => root.focus());
        expect(changes).to.eql([]);
        expect(root.querySelector(currentSelector)).to.eql(null);
        expect(hasSettledFocusOutline(root)).to.eql(true);

        expect(keydown(root, 'ArrowDown').defaultPrevented).to.eql(true);
        expect(navigationChange(changes[0]).next.current).to.eql(target('alpha'));
        expect(hasSettledFocusOutline(root)).to.eql(false);
        expect(visibleBackground(currentBoundary(root))).to.eql(true);

        act(clear);
        expect(document.activeElement).to.equal(root);
        expect(root.querySelector(currentSelector)).to.eql(null);
        expect(hasSettledFocusOutline(root)).to.eql(true);
        expect(keydown(root, 'ArrowUp').defaultPrevented).to.eql(true);
        expect(navigationChange(changes[1]).previous.current).to.eql(undefined);
        expect(navigationChange(changes[1]).next.current).to.eql(target('bravo'));

        act(() => res.dispose());
        await Schedule.micro();
      });
    }

    it('empty cursor → consumes only entry keys on a focused root with a target', async () => {
      const changes: t.KeyValue.Cursor.Change[] = [];
      const cursor = { onChange: (e: t.KeyValue.Cursor.Change) => changes.push(e) };
      const rows = [{ ...row('alpha'), v: <button type='button'>action</button> }];
      const res = await TestReact.render(
        <>
          <KeyValue.UI items={rows} cursor={{ ...cursor, entry: false }} />
          <KeyValue.UI items={[{ k: 'no ID' }]} cursor={cursor} />
          <KeyValue.UI items={rows} cursor={cursor} />
        </>,
        { strict: false },
      );
      const [disabled, noTarget, enabled] = Array.from(res.container.children) as HTMLElement[];
      const button = enabled.querySelector('button') as HTMLButtonElement;
      expect(keydown(enabled, 'ArrowDown').defaultPrevented).to.eql(false); // Not focused yet.
      expect(keydown(enabled, 'Enter').defaultPrevented).to.eql(false);
      for (const el of [disabled, noTarget, button]) {
        act(() => el.focus());
        expect(keydown(el, 'ArrowDown').defaultPrevented).to.eql(false);
        expect(keydown(el, 'Enter').defaultPrevented).to.eql(false);
      }
      act(() => enabled.focus());
      expect(keydown(enabled, 'Enter', { shiftKey: true }).defaultPrevented).to.eql(false);
      expect(keydown(enabled, 'Home').defaultPrevented).to.eql(false);
      expect(keydown(enabled, 'ArrowDown', { altKey: true }).defaultPrevented).to.eql(false);
      expect(keydown(enabled, 'Tab').defaultPrevented).to.eql(false);
      expect(keydown(enabled, 'Tab', { shiftKey: true }).defaultPrevented).to.eql(false);
      expect(changes).to.eql([]);

      act(() => res.dispose());
      await Schedule.micro();
    });

    it('focuses the navigation root on row entry and navigates from keyboard input', async () => {
      const changes: t.KeyValue.Cursor.Change[] = [];

      const Probe: React.FC = () => {
        const [model, setModel] = React.useState<t.KeyValue.Cursor.Model>({});
        return (
          <KeyValue.UI
            items={[row('alpha'), row('bravo')]}
            cursor={{
              model,
              onChange: (e) => {
                changes.push(e);
                setModel(e.next);
              },
            }}
          />
        );
      };

      const res = await TestReact.render(<Probe />, { strict: false });
      const root = firstChild(res.container);
      act(() => DomMock.Mouse.click(firstBoundary(res.container), { altKey: true }));
      await Schedule.micro();

      expect(document.activeElement).to.equal(root);

      const event = keydown(root, 'ArrowDown');
      await Schedule.micro();

      expect(event.defaultPrevented).to.eql(true);
      expect(changes.map((e) => e.reason)).to.eql(['cursor:entry', 'cursor:navigation']);
      expect(entryChange(changes[0]).next.current?.path).to.eql(['alpha']);
      expect(navigationChange(changes[1]).next.current?.path).to.eql(['bravo']);

      act(() => res.dispose());
      await Schedule.micro();
    });
  });

  describe('key/value lanes', () => {
    it('vertical navigation from either lane → adjacent row without a lane', async () => {
      const changes: t.KeyValue.Cursor.Change[] = [];
      let current: t.KeyValue.Cursor.Target | undefined;

      const Probe: React.FC = () => {
        const [model, setModel] = React.useState<t.KeyValue.Cursor.Model>({
          current: target('alpha'),
        });
        current = model.current;
        return (
          <KeyValue.UI
            items={[row('alpha'), row('bravo')]}
            cursor={{
              model,
              onChange: (e) => {
                changes.push(e);
                setModel(e.next);
              },
            }}
          />
        );
      };

      const res = await TestReact.render(<Probe />, { strict: false });
      const root = firstChild(res.container);

      const plainLaneEvent = keydown(root, 'ArrowLeft');
      await Schedule.micro();
      expect(plainLaneEvent.defaultPrevented).to.eql(false);
      expect(current).to.eql({ path: ['alpha'] });

      keydown(root, 'ArrowLeft', { altKey: true });
      await Schedule.micro();
      expect(current).to.eql({ path: ['alpha'], part: 'key' });
      expect(currentBoundary(res.container).getAttribute('data-keyvalue-cursor-current-part')).to
        .eql('key');

      keydown(root, 'ArrowRight', { altKey: true });
      await Schedule.micro();
      expect(current).to.eql({ path: ['alpha'], part: 'value' });
      expect(currentBoundary(res.container).getAttribute('data-keyvalue-cursor-current-part')).to
        .eql('value');

      keydown(root, 'ArrowDown');
      await Schedule.micro();
      expect(current).to.eql({ path: ['bravo'] });

      keydown(root, 'ArrowLeft', { altKey: true });
      expect(current).to.eql({ path: ['bravo'], part: 'key' });
      keydown(root, 'ArrowUp');
      expect(current).to.eql({ path: ['alpha'] });
      expect(currentBoundary(root).hasAttribute('data-keyvalue-cursor-current-part')).to.eql(false);

      expect(changes.map((e) => navigationChange(e).command.name)).to.eql([
        'cursor:left',
        'cursor:right',
        'cursor:next',
        'cursor:left',
        'cursor:previous',
      ]);

      act(() => res.dispose());
      await Schedule.micro();
    });

    it('enters value lane from focused root with Option+ArrowRight, then moves lanes with Option+ArrowLeft', async () => {
      const changes: t.KeyValue.Cursor.Change[] = [];
      let current: t.KeyValue.Cursor.Target | undefined;

      const Probe: React.FC = () => {
        const [model, setModel] = React.useState<t.KeyValue.Cursor.Model>({});
        current = model.current;
        return (
          <KeyValue.UI
            items={[row('alpha'), row('bravo')]}
            cursor={{
              model,
              onChange: (e) => {
                changes.push(e);
                setModel(e.next);
              },
            }}
          />
        );
      };

      const res = await TestReact.render(<Probe />, { strict: false });
      const root = firstChild(res.container);
      act(() => root.focus());

      const entryEvent = keydown(root, 'ArrowRight', { altKey: true });
      await Schedule.micro();
      expect(entryEvent.defaultPrevented).to.eql(true);
      expect(current).to.eql({ path: ['alpha'], part: 'value' });
      expect(currentBoundary(res.container).getAttribute('data-keyvalue-cursor-current-part')).to
        .eql('value');
      expect(currentCells(res.container).value.getAttribute('data-keyvalue-cursor-cell-current'))
        .to.eql('true');
      expect(currentCells(res.container).key.getAttribute('data-keyvalue-cursor-cell-current')).to
        .eql(null);
      expect(visibleBackground(currentCells(res.container).value)).to.eql(true);

      const laneEvent = keydown(root, 'ArrowLeft', { altKey: true });
      await Schedule.micro();
      expect(laneEvent.defaultPrevented).to.eql(true);
      expect(current).to.eql({ path: ['alpha'], part: 'key' });
      expect(currentBoundary(res.container).getAttribute('data-keyvalue-cursor-current-part')).to
        .eql('key');
      expect(currentCells(res.container).key.getAttribute('data-keyvalue-cursor-cell-current')).to
        .eql('true');
      expect(currentCells(res.container).value.getAttribute('data-keyvalue-cursor-cell-current'))
        .to.eql(null);
      expect(visibleBackground(currentCells(res.container).key)).to.eql(true);

      expect(entryChange(changes[0]).entry).to.eql('option-arrow-right');
      expect(navigationChange(changes[1]).command.name).to.eql('cursor:left');

      act(() => res.dispose());
      await Schedule.micro();
    });
  });

  describe('block edges', () => {
    it('moves by hr-delimited block edges from keyboard input', async () => {
      const changes: t.KeyValue.Cursor.Change[] = [];
      let current: t.KeyValue.Cursor.Target | undefined;

      const Probe: React.FC = () => {
        const [model, setModel] = React.useState<t.KeyValue.Cursor.Model>({
          current: KeyValue.Cursor.target(['alpha'], 'value'),
        });
        current = model.current;
        return (
          <KeyValue.UI
            items={[
              row('alpha'),
              { kind: 'hr' },
              row('bravo'),
              row('charlie'),
              { kind: 'hr' },
              { id: 'title', kind: 'title', v: 'Title' },
              row('delta'),
            ]}
            cursor={{
              model,
              onChange: (e) => {
                changes.push(e);
                setModel(e.next);
              },
            }}
          />
        );
      };

      const res = await TestReact.render(<Probe />, { strict: false });
      const root = firstChild(res.container);

      const blockDown = keydown(root, 'ArrowDown', { altKey: true });
      await Schedule.micro();
      expect(blockDown.defaultPrevented).to.eql(true);
      expect(current).to.eql({ path: ['bravo'] });

      const plainDown = keydown(root, 'ArrowDown');
      await Schedule.micro();
      expect(plainDown.defaultPrevented).to.eql(true);
      expect(current).to.eql({ path: ['charlie'] });

      keydown(root, 'ArrowDown', { altKey: true });
      await Schedule.micro();
      expect(current).to.eql({ path: ['title'] });

      keydown(root, 'ArrowUp', { altKey: true });
      await Schedule.micro();
      expect(current).to.eql({ path: ['charlie'] });

      keydown(root, 'ArrowUp', { altKey: true });
      await Schedule.micro();
      expect(current).to.eql({ path: ['bravo'] });

      expect(changes.map((e) => navigationChange(e).command.name)).to.eql([
        'cursor:next-block',
        'cursor:next',
        'cursor:next-block',
        'cursor:previous-block',
        'cursor:previous-block',
      ]);

      act(() => res.dispose());
      await Schedule.micro();
    });
  });

  describe('whole-set edges', () => {
    it('moves to current-scope top and bottom with Home/End and platform command arrows', async () => {
      const changes: t.KeyValue.Cursor.Change[] = [];
      let current: t.KeyValue.Cursor.Target | undefined;

      const Probe: React.FC = () => {
        const [model, setModel] = React.useState<t.KeyValue.Cursor.Model>({
          current: KeyValue.Cursor.target(['bravo'], 'value'),
        });
        current = model.current;
        return (
          <KeyValue.UI
            items={[
              row('alpha'),
              row('bravo'),
              { kind: 'hr' },
              { id: 'group', kind: 'group', items: [row('one'), row('two')] },
              row('charlie'),
            ]}
            cursor={{
              model,
              onChange: (e) => {
                changes.push(e);
                setModel(e.next);
              },
            }}
          />
        );
      };

      const res = await TestReact.render(<Probe />, { strict: false });
      const root = firstChild(res.container);
      const command = commandKey();

      const bottom = keydown(root, 'ArrowDown', command);
      await Schedule.micro();
      expect(bottom.defaultPrevented).to.eql(true);
      expect(current).to.eql({ path: ['charlie'] });

      const home = keydown(root, 'Home');
      await Schedule.micro();
      expect(home.defaultPrevented).to.eql(true);
      expect(current).to.eql({ path: ['alpha'] });

      const end = keydown(root, 'End');
      await Schedule.micro();
      expect(end.defaultPrevented).to.eql(true);
      expect(current).to.eql({ path: ['charlie'] });

      const top = keydown(root, 'ArrowUp', command);
      await Schedule.micro();
      expect(top.defaultPrevented).to.eql(true);
      expect(current).to.eql({ path: ['alpha'] });

      keydown(root, 'ArrowDown');
      await Schedule.micro();
      expect(current).to.eql({ path: ['bravo'] });

      keydown(root, 'ArrowDown', { altKey: true });
      await Schedule.micro();
      expect(current).to.eql({ path: ['group'] });

      keydown(root, 'Enter');
      await Schedule.micro();
      expect(current).to.eql({ path: ['group', 'one'] });

      keydown(root, 'ArrowDown', command);
      await Schedule.micro();
      expect(current).to.eql({ path: ['group', 'two'] });

      const beforeWrongPlatformModifier = changes.length;
      const wrongPlatformModifier = keydown(root, 'ArrowDown', nonCommandKey());
      await Schedule.micro();
      expect(wrongPlatformModifier.defaultPrevented).to.eql(false);
      expect(changes.length).to.eql(beforeWrongPlatformModifier);

      expect(changes.map((e) => navigationChange(e).command.name)).to.eql([
        'cursor:last',
        'cursor:first',
        'cursor:last',
        'cursor:first',
        'cursor:next',
        'cursor:next-block',
        'cursor:enter',
        'cursor:last',
      ]);

      act(() => res.dispose());
      await Schedule.micro();
    });
  });

  describe('groups and scopes', () => {
    it('selects the first addressable group on Enter, then enters and navigates its scope', async () => {
      const changes: t.KeyValue.Cursor.Change[] = [];
      let current: t.KeyValue.Cursor.Target | undefined;

      const Probe: React.FC = () => {
        const [model, setModel] = React.useState<t.KeyValue.Cursor.Model>({});
        current = model.current;
        return (
          <KeyValue.UI
            items={items}
            cursor={{
              model,
              onChange: (e) => {
                changes.push(e);
                setModel(e.next);
              },
            }}
          />
        );
      };

      const res = await TestReact.render(<Probe />, { strict: false });
      const root = firstChild(res.container);
      act(() => root.focus());
      expect(keydown(root, 'Enter').defaultPrevented).to.eql(true);
      expect(current).to.eql(target('group'));
      expect(navigationChange(changes[0]).key).to.eql('Enter');

      keydown(root, 'Enter');
      await Schedule.micro();
      expect(current).to.eql({ path: ['group', 'bravo.one'] });

      keydown(root, 'ArrowRight', { altKey: true });
      await Schedule.micro();
      expect(current).to.eql({ path: ['group', 'bravo.one'], part: 'value' });

      keydown(root, 'Escape');
      await Schedule.micro();
      expect(current).to.eql({ path: ['group', 'bravo.one'] });

      keydown(root, 'ArrowDown');
      await Schedule.micro();
      expect(current).to.eql({ path: ['group', 'group.two'] });

      keydown(root, 'Enter');
      await Schedule.micro();
      expect(current).to.eql({ path: ['group', 'group.two', 'two.a'] });

      keydown(root, 'Escape');
      await Schedule.micro();
      expect(current).to.eql({ path: ['group', 'group.two'] });

      keydown(root, 'Escape');
      await Schedule.micro();
      expect(current).to.eql({ path: ['group'] });

      keydown(root, 'ArrowDown');
      await Schedule.micro();
      expect(current).to.eql({ path: ['charlie'] });

      keydown(root, 'Escape');
      await Schedule.micro();
      expect(current).to.eql(undefined);

      expect(changes.map((e) => navigationChange(e).command.name)).to.eql([
        'cursor:first',
        'cursor:enter',
        'cursor:right',
        'cursor:exit',
        'cursor:next',
        'cursor:enter',
        'cursor:exit',
        'cursor:exit',
        'cursor:next',
        'cursor:exit',
      ]);

      act(() => res.dispose());
      await Schedule.micro();
    });
  });

  describe('guards', () => {
    it('can disable keyboard navigation while keeping cursor entry separate', async () => {
      const changes: t.KeyValue.Cursor.Change[] = [];
      const res = await TestReact.render(
        <KeyValue.UI
          items={[row('alpha'), row('bravo')]}
          cursor={{
            model: { current: target('alpha') },
            navigation: false,
            onChange: (e) => changes.push(e),
          }}
        />,
        { strict: false },
      );
      const root = firstChild(res.container);
      const event = keydown(root, 'ArrowDown');

      expect(root.tabIndex).to.eql(-1);
      expect(event.defaultPrevented).to.eql(false);
      expect(changes.length).to.eql(0);

      act(() => res.dispose());
      await Schedule.micro();
    });
  });
});

/** Check the settled recipe, not mock matching of :focus-visible or browser paint. */
function hasSettledFocusOutline(root: HTMLElement) {
  const selector = `.${root.className}`;
  const rules = Style.Dom.stylesheet().rules.items;
  const style = (selector: string) =>
    rules.find((e) => e.selector === selector && !e.rule.startsWith('@media'))?.style;
  const outline = style(`${selector}:focus-visible`)?.outline;
  const rest = style(selector)?.['--sys-keyvalue-focus-rest'];
  return !!outline && outline !== 'none' && rest !== 'transparent';
}

function commandKey(): KeyboardEventInit {
  return UserAgent.current.is.apple ? { metaKey: true } : { ctrlKey: true };
}

function nonCommandKey(): KeyboardEventInit {
  return UserAgent.current.is.apple ? { ctrlKey: true } : { metaKey: true };
}
