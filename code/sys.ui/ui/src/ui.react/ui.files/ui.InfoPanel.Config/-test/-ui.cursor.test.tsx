import React from 'react';
import { act, TestReact } from '@sys/ui-react/testing/server';
import {
  afterEach,
  beforeEach,
  describe,
  DomMock,
  expect,
  it,
  Schedule,
  type t,
} from '../../../../-test.ts';
import { InfoPanelConfig } from '../mod.ts';

type ConfigItem = t.Files.InfoPanel.Config.Item;

const componentSelector = '[data-component]';
const currentSelector = '[data-keyvalue-cursor-current="true"]';
const cursorRootSelector = '[data-keyvalue-cursor-root="true"]';
const cursorPath = 'data-keyvalue-cursor-path';

describe('Files.InfoPanel.Config.UI: cursor', () => {
  DomMock.init({ beforeEach, afterEach });

  describe('controlled cursor projection', () => {
    it('threads controlled KeyValue cursor into the visible switch root', async () => {
      const res = await renderWithCursor(['group:title']);

      expect(res.container.querySelectorAll(currentSelector).length).to.eql(1);

      act(() => res.dispose());
      await Schedule.micro();
    });

    it('threads controlled KeyValue cursor into the hidden switch root', async () => {
      const res = await renderWithCursor(['status']);

      expect(res.container.querySelectorAll(currentSelector).length).to.eql(1);

      act(() => res.dispose());
      await Schedule.micro();
    });

    it('renders structural divider items as cursor-addressable visible config items', async () => {
      const res = await renderConfig({
        items: ['title', { kind: 'divider', id: 'divider:1' }, 'error'],
        cursor: { model: { current: { path: ['divider:1'] } }, onChange: () => undefined },
      });
      const current = currentBoundary(res.container);

      expect(current.getAttribute('data-keyvalue-cursor-path')).to.eql('/divider:1');

      act(() => res.dispose());
      await Schedule.micro();
    });
  });

  describe('host-owned keyboard entry', () => {
    it('enters the focused visible switch cursor root with Option+Enter', async () => {
      let emitted: t.KeyValue.Cursor.Change | undefined;
      const res = await renderConfig({
        items: ['title', 'error'],
        cursor: {
          model: {},
          onChange: (e) => emitted = e,
        },
      });
      const root = cursorRoot(res.container);
      act(() => root.focus());

      const event = dispatchOptionEnter(root);
      await Schedule.micro();

      const change = entryChange(emitted);
      expect(event.defaultPrevented).to.eql(true);
      expect(change.entry).to.eql('option-enter');
      expect(change.target.path).to.eql(['group:title']);
      expect(document.activeElement).to.equal(root);

      act(() => res.dispose());
      await Schedule.micro();
    });

    it('exits the focused cursor root with Escape', async () => {
      let current: t.KeyValue.Cursor.Target | undefined = { path: ['error'] };

      const Probe = () => {
        return (
          <InfoPanelConfig.UI
            items={['title', 'error']}
            cursor={{
              model: { current },
              onChange: (e) => current = e.next.current,
            }}
          />
        );
      };

      const res = await TestReact.render(<Probe />, { strict: false });
      const root = cursorRoot(res.container);
      act(() => root.focus());

      const event = dispatchKey(root, 'Escape');
      await Schedule.micro();

      expect(event.defaultPrevented).to.eql(true);
      expect(current).to.eql(undefined);

      act(() => res.dispose());
      await Schedule.micro();
    });
  });

  describe('controlled keyboard reorder', () => {
    it('moves the title group as a unit without emitting hidden fields', async () => {
      type Field = t.Files.InfoPanel.Field;
      const emitted: Field[][] = [];
      function Probe() {
        const [fields, setFields] = React.useState<Field[]>(['title', 'title.status', 'error']);
        return (
          <InfoPanelConfig.UI
            fields={fields}
            onFieldsChange={({ next }) => {
              emitted.push(next);
              setFields(next);
            }}
            cursor={{ model: { current: { path: ['group:title'] } }, onChange() {} }}
          />
        );
      }

      using res = await TestReact.render(<Probe />);
      const root = focusRoot(res.container);
      expect(rowPaths(root)).to.eql(['/group:title', '/error']);

      expect(dispatchKey(root, 'ArrowDown', { altKey: true }).defaultPrevented).to.be.true;
      expect(emitted).to.eql([['error', 'title', 'title.status']]);
      expect(rowPaths(root)).to.eql(['/error', '/group:title']);
    });

    it('inserts, browses to, and moves the same divider in the structural order', async () => {
      function Probe() {
        const [items, setItems] = React.useState<ConfigItem[]>(['title', 'title.status', 'error']);
        const [model, setModel] = React.useState<t.KeyValue.Cursor.Model>({
          current: { path: ['group:title'] },
        });
        return (
          <InfoPanelConfig.UI
            items={items}
            onItemsChange={({ next }) => setItems(next)}
            cursor={{ model, onChange: ({ next }) => setModel(next) }}
          />
        );
      }

      using res = await TestReact.render(<Probe />);
      const root = focusRoot(res.container);
      expect(dispatchOptionEnter(root).defaultPrevented).to.be.true;
      expect(rowPaths(root)).to.eql(['/group:title', '/divider:1', '/error']);

      expect(dispatchKey(root, 'ArrowDown').defaultPrevented).to.be.true;
      expect(currentBoundary(root).getAttribute(cursorPath)).to.eql('/divider:1');

      expect(dispatchKey(root, 'ArrowUp', { altKey: true }).defaultPrevented).to.be.true;
      expect(rowPaths(root)).to.eql(['/divider:1', '/group:title', '/error']);
      expect(currentBoundary(root).getAttribute(cursorPath)).to.eql('/divider:1');
    });
  });

  describe('host-owned divider insertion', () => {
    it('inserts a divider after the visible current cursor target with Option+Enter', async () => {
      let emitted: ConfigItem[] | undefined;
      const res = await renderConfig({
        items: ['title', 'error'],
        onItemsChange: (e) => emitted = e.next,
        cursor: { model: { current: { path: ['error'] } }, onChange: () => undefined },
      });
      const event = dispatchOptionEnter(focusRoot(res.container));
      await Schedule.micro();

      expect(event.defaultPrevented).to.eql(true);
      expect(emitted).to.eql(['title', 'error', { kind: 'divider', id: 'divider:1' }]);

      act(() => res.dispose());
      await Schedule.micro();
    });

    describe('guards', () => {
      it('enters browsing on the first press and inserts only on a fresh press', async () => {
        const emitted: ConfigItem[][] = [];
        const Probe = () => {
          const [model, setModel] = React.useState<t.KeyValue.Cursor.Model>({});
          return (
            <InfoPanelConfig.UI
              items={['title', 'error']}
              onItemsChange={(e) => emitted.push(e.next)}
              cursor={{ model, onChange: (e) => setModel(e.next) }}
            />
          );
        };

        const res = await TestReact.render(<Probe />, { strict: false });
        const root = focusRoot(res.container);
        const first = dispatchKey(root, 'Enter', { altKey: true });
        await Schedule.micro();
        expect(first.defaultPrevented).to.eql(true);
        expect(currentBoundary(res.container).getAttribute('data-keyvalue-cursor-path')).to.eql(
          '/group:title',
        );
        expect(emitted).to.eql([]);

        const repeated = dispatchKey(root, 'Enter', { altKey: true, repeat: true });
        releaseOptionEnter(root);
        expect(repeated.defaultPrevented).to.eql(false);
        expect(emitted).to.eql([]);
        expect(dispatchOptionEnter(root).defaultPrevented).to.eql(true);
        expect(emitted).to.eql([['title', { kind: 'divider', id: 'divider:1' }, 'error']]);

        act(() => res.dispose());
        await Schedule.micro();
      });

      it('does not retry insertion when the host refuses the proposal', async () => {
        const emitted: ConfigItem[][] = [];
        const res = await renderConfig({
          items: ['title', 'error'],
          onItemsChange: (e) => emitted.push(e.next),
          cursor: { model: { current: { path: ['error'] } }, onChange: () => undefined },
        });
        const root = focusRoot(res.container);
        const first = dispatchKey(root, 'Enter', { altKey: true });
        const repeated = dispatchKey(root, 'Enter', { altKey: true, repeat: true });
        releaseOptionEnter(root);

        expect(first.defaultPrevented).to.eql(true);
        expect(repeated.defaultPrevented).to.eql(false);
        expect(emitted).to.eql([['title', 'error', { kind: 'divider', id: 'divider:1' }]]);

        act(() => res.dispose());
        await Schedule.micro();
      });

      it('does not insert during composition', async () => {
        let emitted: ConfigItem[] | undefined;
        const res = await renderConfig({
          items: ['title', 'error'],
          onItemsChange: (e) => emitted = e.next,
          cursor: { model: { current: { path: ['error'] } }, onChange: () => undefined },
        });
        const root = focusRoot(res.container);
        const event = dispatchKey(root, 'Enter', { altKey: true, isComposing: true });
        releaseOptionEnter(root);

        expect(event.defaultPrevented).to.eql(false);
        expect(emitted).to.eql(undefined);

        act(() => res.dispose());
        await Schedule.micro();
      });

      it('does not insert if the visible root loses focus during capture', async () => {
        let emitted: ConfigItem[] | undefined;
        const res = await renderConfig({
          items: ['title', 'error'],
          onItemsChange: (e) => emitted = e.next,
          cursor: { model: { current: { path: ['error'] } }, onChange: () => undefined },
        });
        const root = focusRoot(res.container);
        const button = selectElement(root, 'button');
        root.ownerDocument.addEventListener('keydown', () => button.focus(), {
          capture: true,
          once: true,
        });
        const event = dispatchOptionEnter(root);

        expect(document.activeElement).to.equal(button);
        expect(event.defaultPrevented).to.eql(false);
        expect(emitted).to.eql(undefined);

        act(() => res.dispose());
        await Schedule.micro();
      });

      it('does not insert when the current target is already before a divider', async () => {
        let emitted: ConfigItem[] | undefined;
        const res = await renderConfig({
          items: ['error', { kind: 'divider', id: 'divider:1' }, 'events'],
          onItemsChange: (e) => emitted = e.next,
          cursor: { model: { current: { path: ['error'] } }, onChange: () => undefined },
        });
        const event = dispatchOptionEnter(focusRoot(res.container));
        await Schedule.micro();

        expect(event.defaultPrevented).to.eql(false);
        expect(emitted).to.eql(undefined);

        act(() => res.dispose());
        await Schedule.micro();
      });

      it('does not insert from the focused hidden root even with a visible current target', async () => {
        let emitted: ConfigItem[] | undefined;
        const res = await renderConfig({
          items: ['title', 'error'],
          onItemsChange: (e) => emitted = e.next,
          cursor: { model: { current: { path: ['error'] } }, onChange: () => undefined },
        });
        const roots = res.container.querySelectorAll<HTMLElement>(cursorRootSelector);
        expect(roots).to.have.length(2);
        const hidden = roots.item(1);
        act(() => hidden.focus());
        expect(document.activeElement).to.equal(hidden);
        const event = dispatchOptionEnter(hidden);
        await Schedule.micro();

        expect(event.defaultPrevented).to.eql(false);
        expect(emitted).to.eql(undefined);

        act(() => res.dispose());
        await Schedule.micro();
      });

      it('does not insert without a structural item source', async () => {
        let emitted: ConfigItem[] | undefined;
        const res = await renderConfig({
          fields: ['title', 'error'],
          onItemsChange: (e) => emitted = e.next,
          cursor: { model: { current: { path: ['error'] } }, onChange: () => undefined },
        });
        const event = dispatchOptionEnter(focusRoot(res.container));
        await Schedule.micro();

        expect(event.defaultPrevented).to.eql(false);
        expect(emitted).to.eql(undefined);

        act(() => res.dispose());
        await Schedule.micro();
      });

      it('does not insert when the cursor is disabled', async () => {
        let emitted: ConfigItem[] | undefined;
        const res = await renderConfig({
          items: ['title', 'error'],
          onItemsChange: (e) => emitted = e.next,
          cursor: {
            enabled: false,
            model: { current: { path: ['error'] } },
            onChange: () => undefined,
          },
        });
        const event = dispatchOptionEnter(componentRoot(res.container));
        await Schedule.micro();

        expect(event.defaultPrevented).to.eql(false);
        expect(emitted).to.eql(undefined);

        act(() => res.dispose());
        await Schedule.micro();
      });

      it('does not insert from a focused switch control descendant', async () => {
        let emitted: ConfigItem[] | undefined;
        const res = await renderConfig({
          items: ['title', 'error'],
          onItemsChange: (e) => emitted = e.next,
          cursor: { model: { current: { path: ['error'] } }, onChange: () => undefined },
        });
        const button = selectElement(res.container, 'button');
        act(() => button.focus());

        dispatchOptionEnter(button);
        await Schedule.micro();

        expect(emitted).to.eql(undefined);

        act(() => res.dispose());
        await Schedule.micro();
      });
    });
  });
});

/**
 * Helpers:
 */

function renderConfig(props: t.Files.InfoPanel.Config.Props) {
  return TestReact.render(<InfoPanelConfig.UI {...props} />, { strict: false });
}

function renderWithCursor(path: t.ObjectPath) {
  return renderConfig({
    fields: ['title'],
    cursor: { model: { current: { path } }, onChange: () => undefined },
  });
}

function rowPaths(root: HTMLElement) {
  return Array.from(
    root.querySelectorAll(`:scope > [${cursorPath}]`),
    (el) => el.getAttribute(cursorPath),
  );
}

function currentBoundary(container: HTMLElement): HTMLElement {
  return selectElement(container, currentSelector);
}

function cursorRoot(container: HTMLElement): HTMLElement {
  return selectElement(container, cursorRootSelector);
}

function focusRoot(container: HTMLElement): HTMLElement {
  const root = cursorRoot(container);
  act(() => root.focus());
  expect(document.activeElement).to.equal(root);
  return root;
}

function componentRoot(container: HTMLElement): HTMLElement {
  return selectElement(container, componentSelector);
}

function selectElement(container: HTMLElement, selector: string): HTMLElement {
  const el = container.querySelector(selector);
  if (el === null) throw new Error(`Expected test element matching selector: ${selector}`);
  return el as HTMLElement;
}

function dispatchOptionEnter(target: EventTarget): KeyboardEvent {
  const event = dispatchKey(target, 'Enter', { altKey: true });
  releaseOptionEnter(target);
  return event;
}

function releaseOptionEnter(target: EventTarget) {
  const event = DomMock.Keyboard.keyupEvent('Enter', { bubbles: true, altKey: true });
  act(() => target.dispatchEvent(event));
}

function dispatchKey(
  target: EventTarget,
  key: string,
  init: KeyboardEventInit = {},
): KeyboardEvent {
  const event = DomMock.Keyboard.keydownEvent(key, {
    bubbles: true,
    cancelable: true,
    ...init,
  });
  act(() => target.dispatchEvent(event));
  return event;
}

function entryChange(change?: t.KeyValue.Cursor.Change): t.KeyValue.Cursor.EntryChange {
  expect(change?.reason).to.eql('cursor:entry');
  return change as t.KeyValue.Cursor.EntryChange;
}
