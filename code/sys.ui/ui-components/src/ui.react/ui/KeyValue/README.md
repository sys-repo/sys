# KeyValue

`KeyValue.UI` renders the rows and groups in `items`. Each row pairs a label (`k`) with an optional
value (`v`).

## Navigation

**The cursor says where I am. Focus says what I’m operating.**

With a [controlled cursor](#controlling-the-cursor), Tab to a link. Its row becomes current, but
focus stays on the link. Enter follows the link. Esc lets you browse the row without opening it.

### While browsing

The table itself has focus. With no current item, ↓ or Enter starts at the first navigable item; ↑
starts at the last. With a current item:

- **↑/↓** move between siblings. **Home/End** or **Command + ↑/↓** (Ctrl elsewhere) jump to the
  first or last sibling.
- **PageUp/PageDown** go to the current block’s edge, then across the divider. A standalone `hr`
  separates blocks. A row’s `divider` does not. Without two navigable blocks in this group or a
  different destination, the browser keeps the key.
- **Option + ↑/↓** on Apple devices or **Alt + ↑/↓** elsewhere
  [move the item](#selection-and-reorder) when reorder is enabled. They never move the cursor.
- **Enter** moves to a group’s first navigable child. **Esc** returns to the parent group or clears
  the cursor at the top level.
- **Tab** starts at the first tab stop in the item, including its label. If there’s none, continue
  to the next stop, even outside the table.
- **Shift+Tab** goes to the last eligible stop before the item. If there’s none, leave the table.

In `KeyValue.Switches.UI`, Space requests a toggle of the current enabled switch. In `onToggle`, set
`value` to `e.next`.

### While using a control

Tab and Shift+Tab follow the browser’s usual order. The control gets first use of its keys. A switch
handles Space, a counter uses ↑/↓ to change its value, and a popup can use Esc to close.

- **Esc**, if unused, returns focus to the table when the control’s item is current. Press Esc again
  to go up a level or clear the cursor.
- **↑/↓** on a simple link, button or switch can resume browsing at the previous or next sibling
  when the control doesn’t use the arrow. Editors and composite controls keep their arrows.

### Controlling the cursor

Pass a [cursor](./t.ts) with `model` and `onChange`. Accept a move by setting `model` to `e.next`.
Give each navigable item and enclosing group a stable, nonblank ID unique among siblings. Titles and
standalone dividers with IDs participate too.

With entry and keyboard navigation enabled, focusing a control in another item requests that item
(`reason: 'cursor:entry'`, `entry: 'focus'`). Moving between controls in the current item makes no
new request. In a custom control, call `preventDefault()` in `onKeyDown` for keys it handles.

An arrow from a control starts at its own item. If that differs from `model.current`, the change
keeps your model as `previous` and uses `cursor:set` so you can replay the move. Accept `e.next` in
the same update as `onChange` to return focus to the table. A later update moves only the cursor.

## Copy a row

You choose what Copy writes. Here the link shows a short ID, but Copy writes the full URL.

```tsx
import { useState } from 'react';
import { Buttons } from 'jsr:@sys/ui-components/react/button';
import { KeyValue } from 'jsr:@sys/ui-components/react/key-value';
import type * as t from 'jsr:@sys/ui-components/t';

function DocumentRow({ shortId, url }: { shortId: string; url: string }) {
  const [model, setModel] = useState<t.KeyValue.Cursor.Model>({});
  const { activate, status } = Buttons.Copy.useAction(() => navigator.clipboard.writeText(url));
  const row = {
    id: 'document',
    k: 'Document',
    v: shortId,
    href: url,
    copy: { 'aria-label': 'Copy document URL', onCopy: activate, status },
  };
  return (
    <div style={{ paddingInlineEnd: 20 }}>
      <KeyValue.UI items={[row]} cursor={{ model, onChange: (e) => setModel(e.next) }} />
    </div>
  );
}
```

Click or tap Copy. From the link, press Esc, then Command+C on Apple devices or Ctrl+C elsewhere.
You can also Tab to the table and use ↓ to choose a row. The shortcut acts on the current row only
while the table itself has focus. Selected text takes precedence, even outside the row.

The Copy button works without a cursor or row ID. It stays out of the Tab order and doesn’t change
the current row. If the shortcut is unavailable, provide a visible, keyboard-accessible alternative.

### Feedback

Return the write promise to `useAction`. Let it reject on failure or Copy will report success. If
the document can change, set `key={documentId}` on `DocumentRow` to keep feedback with its document.

Without [feedback](../Button/README.md), omit `status` and handle failures in `onCopy`.

### Placement

Leave 20px clear beyond the table’s inline end (right in LTR, left in RTL). The button takes no
space from the value. It’s only as tall as the row, so check the touch target.

Hover reveals Copy. With the pointer outside the table, Copy appears on the current row when the
table itself has keyboard focus. On devices without hover or with a coarse pointer, Copy stays
visible.

## Selection and reorder

Press ↓ to browse the next item. Press Option/Alt + ↓ to move **this** item down one place. From a
control, press Esc first to browse its row. The table keeps focus and the same item stays current.
At either end, the shortcut stops without scrolling or wrapping.

Supply a controlled cursor and `reorder={{ onChange: ({ next }) => setItems(next) }}` on the enabled
table. Each direct item needs a unique, stable `id` or `reorder.getItemId` result. The ID must
follow the item, not its array index. The cursor still uses `item.id`.

A move swaps physical neighbours, including titles, spacers and standalone dividers without cursor
IDs. A row’s own divider travels with it. A group moves as one item; press Esc to leave a child
before moving its group. Only your update to `items` changes the order. Keyboard movement makes no
cursor request, and only a pointer drag calls `onStart` and `onEnd`.

In reorder mode, links and controls keep their own gestures. To select text with the mouse instead
of dragging, start on a value with `userSelect: 'text'` or a key with `keySelectable` enabled. Drag
from a non-selectable label or empty space.

### Shortcut migration

**Option/Alt + ↑/↓ can now edit the order.** Replace block-navigation hints and bindings with
PageUp/PageDown, even in tables without reorder. Handle `'PageUp'` and `'PageDown'` in exhaustive
`Cursor.NavigationKey` switches. `nextBlock`, `previousBlock` and their replayable cursor commands
are unchanged.
