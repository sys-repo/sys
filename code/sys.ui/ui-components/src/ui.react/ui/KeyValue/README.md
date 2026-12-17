# KeyValue row Copy

A row can copy something other than what it displays. You supply the write; KeyValue provides the
button and an optional shortcut. Here the link displays a short ID, but Copy writes the full URL:

```tsx
import { Buttons } from 'jsr:@sys/ui-components/react/button';
import { KeyValue } from 'jsr:@sys/ui-components/react/key-value';

function DocumentRow({ shortId, url }: { shortId: string; url: string }) {
  const { activate, status } = Buttons.Copy.useAction(() => navigator.clipboard.writeText(url));
  const row = {
    k: 'Document',
    v: shortId,
    href: url,
    copy: { 'aria-label': 'Copy document URL', onCopy: activate, status },
  };
  return (
    <div style={{ paddingInlineEnd: 20 }}>
      <KeyValue.UI items={[row]} />
    </div>
  );
}
```

## Confirmation

Return the actual write promise from the callback passed to `useAction`. Let failures reject;
otherwise a failed write can show as copied. If a slot can switch documents, put `key={documentId}`
on `DocumentRow` so a late result for the old document cannot appear on its replacement.

Without confirmation, omit `status` and handle failures in `onCopy`. See the
[Button guide](../Button/README.md) for sharing an action and its feedback.

## Placement

Leave 20px clear beyond the inline end of KeyValue (right in LTR, left in RTL). Existing padding is
enough if nothing clips or covers the button. Copy takes no space from the value.

Hover the row to reveal Copy. On devices without hover or with a coarse pointer, Copy stays visible.
The target is 20px wide and only as tall as the row; check that it is large enough for your users.

## Keyboard and selection

- **Button:** Tab to reveal Copy, then press Enter or Space. No row ID or cursor needed.
- **Row shortcut:** In an enabled KeyValue with keyboard navigation, pass `cursor.model` and adopt
  `e.next` in `cursor.onChange`. Give the row and any enclosing groups nonblank IDs unique among
  siblings (see `Cursor.Props` in the [types](./t.ts)). With KeyValue itself focused and a copyable
  row current, press Command+C on Apple devices or Ctrl+C elsewhere. It calls the same `onCopy`
  without moving focus. With keyboard focus and the pointer outside KeyValue, the current row
  reveals Copy.

A row highlight alone is not focus. Native text selections, even outside the row, and focused
controls keep their normal Copy behavior.

In reorder mode, links and controls keep their own gestures. To select text with the mouse instead
of dragging, start on a value with `userSelect: 'text'` or a key with `keySelectable` enabled. Drag
from a non-selectable label or empty space.
