# KeyValue

`KeyValue.UI` renders the rows and groups in `items`. Each row pairs a label (`k`) with an optional
value (`v`).

## Navigation

**The cursor says where I am. Focus says what I’m operating.**

Tab to a link and Enter follows it. If the link’s item is current, Esc can return to browsing
without opening it. The [host decides what becomes current](#controlling-the-cursor).

### While browsing

The table itself has focus. With entry enabled and no current item in this table, ↓ or Enter
requests the first navigable item at the top level; ↑ requests the last. Esc leaves the cursor
unchanged. With a current item:

- **↑/↓** move between siblings. **Home/End** or **Command + ↑/↓** (Ctrl elsewhere) jump to the
  first or last sibling.
- **PageUp/PageDown** go to the current block’s edge, then across the divider. A standalone `hr`
  separates blocks. A row’s `divider` does not. Without two navigable blocks in this group or a
  different destination, the browser keeps the key.
- **Option + ↑/↓** on Apple devices or **Alt + ↑/↓** elsewhere
  [move the current top-level item](#reordering) when reorder is enabled. They never move the
  cursor.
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

Pass a [cursor](./t.ts) with `model` and `onChange`. Accept a request by setting `model` to
`e.next`. Give each navigable item and enclosing group a stable, nonblank ID unique among siblings.
Titles and standalone dividers with IDs participate too.

A shared cursor remembers one path. Each table resolves that path against its own items, so a path
that exists in both tables can be current in both. Use separate models to remember a different
position in each table.

With entry and keyboard navigation enabled, focusing a control in another item requests that item
(`reason: 'cursor:entry'`, `entry: 'focus'`). Moving between controls in the current item makes no
new request. In a custom control, call `preventDefault()` in `onKeyDown` for keys it handles.

When a control yields an arrow, the move starts from its item, even if that item isn’t current.
Accept `e.next` in the same update as `onChange` to return focus to the table. A later update moves
only the cursor.

## Copy a row

Use `copy.label` to give the icon button an accessible name that describes what it copies. Here the
link shows a short ID, but Copy writes the full URL.

```tsx
import { useState } from 'react';
import { KeyValue } from 'jsr:@sys/ui-components/react/key-value';
import type * as t from 'jsr:@sys/ui-components/t';

type Doc = { id: string; name: string; shortId: string; url: string };

function Documents({ documents }: { documents: readonly Doc[] }) {
  const [model, setModel] = useState<t.KeyValue.Cursor.Model>({});
  const items = documents.map((doc) => ({
    id: doc.id,
    k: doc.name,
    v: doc.shortId,
    href: doc.url,
    copy: {
      label: `Copy URL for ${doc.name}`,
      write: () => navigator.clipboard.writeText(doc.url),
    },
  }));
  return (
    <div style={{ paddingInlineEnd: 20 }}>
      <KeyValue.UI items={items} cursor={{ model, onChange: (e) => setModel(e.next) }} />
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

Return the actual write promise. Let it reject on failure or Copy will report success. When
migrating from `onCopy` and `status`, pass the original writer, not `activate`: activation resolves
even on failure. The icon and shortcut share one pending write. Each row reports its own outcome.

Give each row and enclosing group a stable `id` unique among siblings. Without one, a held press,
pending write or feedback may stay with a position. Pressing on one row and releasing after a
replacement can copy the replacement’s data.

Recreating `write` does not interrupt a pending attempt. The next attempt uses the latest writer.

When **the same row starts copying a different subject**, change `copy.revision`. This discards any
held press and clears feedback without replacing the cells or cancelling a write in progress.

### Placement

Leave 20px clear beyond the table’s inline end (right in LTR, left in RTL). The button takes no
space from the value. It’s only as tall as the row, so check the touch target.

Hover reveals Copy. With the pointer outside the table, Copy appears on the current row when the
table itself has keyboard focus. On devices without hover or with a coarse pointer, Copy stays
visible.

## Reordering

Press ↓ to browse the next item. Press Option/Alt + ↓ to move **this** item down one place. Hold to
keep moving. To reverse, keep Option/Alt down and press ↑. The table keeps focus and the same item
stays current. At either end, the shortcut stops without scrolling or wrapping.

Each step swaps neighbours. Titles, spacers and standalone dividers count even without a cursor ID.
A row’s own divider travels with it. A group moves as one item. From a control, press Esc to browse
its row. From a nested row, press Esc until the top-level group is current.

### Controlling the order

**You own the order.** KeyValue proposes a new array through `reorder.onChange`. To accept it, pass
`next` back as `items`: `reorder={{ onChange: ({ next }) => setItems(next) }}`.

Each native key repeat proposes at most one step from the order you’ve rendered. If you leave that
order unchanged, the next repeat requests the same move. A hold never transfers to another item.
Keyboard moves make no cursor request. Only pointer drags call `onStart` and `onEnd`. Once a drag
starts, releasing the pointer won’t activate the row or toggle its switch, even if you drag it back
to its original position.

Give every top-level item a unique, stable reorder ID. It defaults to `item.id`. Use
`reorder.getItemId` to supply a different ID that follows the item, not its array index. Keyboard
navigation still requires `item.id` and a [controlled cursor](#controlling-the-cursor).

Setting `enabled={false}` blocks keyboard reordering but not dragging. To disable both, set
`reorder.enabled` to `false` or omit `reorder`.

Switching into or out of reorder mode replaces the table, including focused controls and unsaved
cell state. Missing or duplicate reorder IDs can also trigger this fallback. Keep drafts in the host
if you need them to survive. Toggling projection animation alone preserves the rows.

### Selecting text while dragging is enabled

Links and controls keep their own gestures. To select text with the mouse, start on a value with
`userSelect: 'text'` or a key with `keySelectable` enabled. To drag, start on a non-selectable label
or empty space.

### Shortcut migration

**Option/Alt + ↑/↓ can now edit the order.** Replace block-navigation hints and bindings with
PageUp/PageDown, even in tables without reorder. Handle `'PageUp'` and `'PageDown'` in exhaustive
`Cursor.NavigationKey` switches. `nextBlock`, `previousBlock` and their replayable cursor commands
are unchanged.
