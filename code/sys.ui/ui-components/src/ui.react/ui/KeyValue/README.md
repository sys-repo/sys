# KeyValue

`KeyValue.UI` renders the rows and groups in `items`. Each row pairs a label (`k`) with an optional
value (`v`).

## Navigation

Add a [cursor](./t.ts) to navigate by item. In `onChange`, set `model` to `e.next` to accept a move.
The browser controls focus and text selection. Tabbing to a link doesn’t make its row current.

Give each navigable item and its enclosing groups stable, nonblank IDs unique among siblings. Titles
and standalone dividers with IDs participate too.

Tab to the table. With no current item, ↓ or Enter starts at the first navigable item, ↑ at the
last. Use ↑/↓ between siblings. Enter moves into a group. Esc returns to the parent group or clears
the cursor at the top level.

In `KeyValue.Switches.UI`, Space on the focused table requests a toggle of the current enabled
switch. A focused switch handles Space itself. In `onToggle`, set `value` to `e.next`.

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

Click or tap Copy. For keyboard access, Tab to the table, press ↓, then Command+C on Apple devices
or Ctrl+C elsewhere. The shortcut acts on the current row only while the table itself has focus.
Selected text takes precedence, even outside the row.

The button works without a cursor or row ID but stays out of the Tab order. If the shortcut is
unavailable, provide a visible, keyboard-accessible alternative.

### Feedback

Return the write promise to `useAction`. Let it reject on failure or Copy will report success. If
the document can change, set `key={documentId}` on `DocumentRow` to keep feedback with its document.

Without [feedback](../Button/README.md), omit `status` and handle failures in `onCopy`.

### Placement

Leave 20px clear beyond the table’s inline end (right in LTR, left in RTL). The button takes no
space from the value. It’s only as tall as the row, so check the touch target.

Hover reveals Copy. With the pointer outside the table, keyboard focus reveals it on the current
row. On devices without hover or with a coarse pointer, Copy stays visible.

## Selection and reorder

In reorder mode, links and controls keep their own gestures. To select text with the mouse instead
of dragging, start on a value with `userSelect: 'text'` or a key with `keySelectable` enabled. Drag
from a non-selectable label or empty space.
