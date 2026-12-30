import React from 'react';
import { describe, expectTypeOf, it, type t } from '../../../-test.ts';
import { KeyValue } from '../mod.ts';

describe('KeyValue: public types', () => {
  it('accepts stable IDs on every item kind and per-side row options', () => {
    const x: t.KeyValue.Item.Spacing = [1, 2];
    const opacity: t.KeyValue.Item.Opacity = { k: 0.5, v: 0.75 };
    const link: t.KeyValue.Link.Props = {
      href: 'https://example.com',
      open: 'inline',
      display: 'trim-http',
    };
    const href = { k: true, v: link } satisfies t.KeyValue.Link.Href;
    const items = [
      { id: 'row', k: 'Site', v: link.href, href, x, opacity },
      { id: 'title', kind: 'title', v: 'Title' },
      { id: 'hr', kind: 'hr' },
      { id: 'spacer', kind: 'spacer', size: 8 },
      { id: 'group', kind: 'group', items: [{ id: 'child', k: 'Nested' }] },
    ] satisfies t.KeyValue.Item[];
    React.createElement(KeyValue.UI, { items });
    expectTypeOf(link).toMatchTypeOf<t.KeyValue.Link.Def>();
    expectTypeOf(link.open).toEqualTypeOf<t.KeyValue.Link.Open | undefined>();
    expectTypeOf(link.display).toEqualTypeOf<t.KeyValue.Link.Display | undefined>();
  });

  it('row Copy → require the write, not a host-owned action or status', () => {
    const copy: t.KeyValue.Item.Copy = { label: 'Copy URL', write: () => Promise.resolve() };
    const row: Pick<t.KeyValue.Item.Row, 'copy'> = { copy };
    expectTypeOf(row).toEqualTypeOf<{ readonly copy?: t.KeyValue.Item.Copy }>();
    expectTypeOf(copy).toEqualTypeOf<{
      readonly label: string;
      readonly write: () => Promise<void>;
      readonly revision?: number;
    }>();
  });

  it('exposes the action, conversion and projection contracts', () => {
    expectTypeOf(KeyValue.ActionButton).toEqualTypeOf<React.FC<t.KeyValue.ActionButton.Props>>();
    expectTypeOf(KeyValue.fromObject).toEqualTypeOf<t.KeyValue.FromObject>();
    const items = KeyValue.fromObject({ a: 1 });
    expectTypeOf(items[0]?.id).toEqualTypeOf<string | undefined>();
    const projection: t.KeyValue.Animation.Projection = { duration: 150, ease: 'easeInOut' };
    React.createElement(KeyValue.UI, { items, animation: { projection } });
  });

  it('accepts layout gaps but not root styles on KeyValue or Switches', () => {
    const gaps = { rowGap: 9, columnGap: 17 } satisfies t.KeyValue.Layout.Common;
    const layout = { ...gaps, kind: 'table', keyAlign: 'right' } satisfies t.KeyValue.Layout.Table;
    const spaced = { ...gaps, kind: 'spaced' } satisfies t.KeyValue.Layout.Spaced;
    React.createElement(KeyValue.UI, { layout });
    React.createElement(KeyValue.Switches.UI, { layout: spaced });
    const style = { gap: '9px 17px' };
    // @ts-expect-error Grid styles are not part of KeyValue's public props.
    React.createElement(KeyValue.UI, { layout, style });
    // @ts-expect-error Switches uses the same layout boundary as KeyValue.
    React.createElement(KeyValue.Switches.UI, { layout: spaced, style });
  });

  it('narrows cursor requests by reason and reserves target payloads for cursor:set', () => {
    const target = KeyValue.Cursor.target(['group', 'child']);
    const cursor = {
      model: { current: target },
      entry: 'click',
      arrival: 'flash',
      navigation: 'keyboard',
      onChange(e) {
        expectTypeOf(e.next).toEqualTypeOf<t.KeyValue.Cursor.Model>();
        if (e.reason === 'cursor:entry') {
          expectTypeOf(e).toEqualTypeOf<t.KeyValue.Cursor.EntryChange>();
          expectTypeOf(e.entry).toEqualTypeOf<t.KeyValue.Cursor.EntryInput>();
          expectTypeOf(e.command).toEqualTypeOf<t.KeyValue.Cursor.Command<'cursor:set'>>();
        } else {
          expectTypeOf(e).toEqualTypeOf<t.KeyValue.Cursor.NavigationChange>();
          expectTypeOf(e.key).toEqualTypeOf<t.KeyValue.Cursor.NavigationKey>();
        }
      },
    } satisfies t.KeyValue.Cursor.Props;
    React.createElement(KeyValue.UI, { cursor });
    expectTypeOf(KeyValue.Cursor.scope([])).toEqualTypeOf<t.KeyValue.Cursor.Scope>();
    KeyValue.Cursor.cmd(cursor.model, [], { name: 'cursor:next-block', payload: {} });
    // @ts-expect-error A block move derives its destination from the current scope.
    KeyValue.Cursor.cmd(cursor.model, [], { name: 'cursor:next-block', payload: { target } });
  });

  it('keyboard adapters carry the host element type through their refs', () => {
    const keyboard = KeyValue.Cursor.Keyboard;
    expectTypeOf(keyboard).toEqualTypeOf<t.KeyValue.Cursor.Keyboard.Lib>();
    expectTypeOf(keyboard.useEntry).toEqualTypeOf<t.KeyValue.Cursor.Keyboard.UseEntry>();
    expectTypeOf(keyboard.useInsertAfter).toEqualTypeOf<
      t.KeyValue.Cursor.Keyboard.UseInsertAfter
    >();
    type Ref = React.RefObject<HTMLFormElement | null>;
    type FormHook = (args: { ref: Ref }) => { ref: Ref };
    expectTypeOf(keyboard.useEntry<HTMLFormElement>).toMatchTypeOf<FormHook>();
    expectTypeOf(keyboard.useInsertAfter<HTMLFormElement>).toMatchTypeOf<FormHook>();
  });

  it('keyboard adapters support default div refs and concrete insertion items', () => {
    const { useEntry, useInsertAfter } = KeyValue.Cursor.Keyboard;
    function useDefaults() {
      const entry = useEntry();
      const insert = useInsertAfter({ createItem: { kind: 'hr', id: 'cut' } });
      return [entry.ref, insert.ref] as const;
    }
    type Ref = React.RefObject<HTMLDivElement | null>;
    expectTypeOf(useDefaults).toEqualTypeOf<() => readonly [Ref, Ref]>();
  });

  it('drag lifecycle supplies readonly snapshots; order changes supply next', () => {
    const reorder = {
      onStart(e) {
        expectTypeOf(e).toEqualTypeOf<t.KeyValue.Reorder.Start>();
        expectTypeOf(e.active).toEqualTypeOf<t.KeyValue.Reorder.ItemRef>();
        expectTypeOf(e.items).toEqualTypeOf<readonly t.KeyValue.Item[]>();
      },
      onChange(e) {
        expectTypeOf(e).toEqualTypeOf<t.KeyValue.Reorder.Change>();
        expectTypeOf(e).toEqualTypeOf<{ readonly next: t.KeyValue.Item[] }>();
      },
      onEnd(e) {
        expectTypeOf(e).toEqualTypeOf<t.KeyValue.Reorder.End>();
        expectTypeOf(e.active).toEqualTypeOf<t.KeyValue.Reorder.ItemRef>();
        expectTypeOf(e.items).toEqualTypeOf<readonly t.KeyValue.Item[]>();
        expectTypeOf(e.changed).toEqualTypeOf<boolean>();
      },
    } satisfies t.KeyValue.Reorder;
    React.createElement(KeyValue.UI, { reorder });
  });
});
