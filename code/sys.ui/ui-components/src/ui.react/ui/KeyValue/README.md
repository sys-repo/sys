# KeyValue row Copy

You choose what Copy writes. Here the link shows a short ID, but both the button and the keyboard
shortcut copy the full URL.

- **Pointer:** Hover the row and click Copy. On a touch screen, tap Copy.
- **Keyboard:** Tab to KeyValue, press ↓ to reach Document, then press Command+C on Apple devices or
  Ctrl+C elsewhere. Focus stays on KeyValue. Tab and Shift+Tab skip the row’s Copy button.
- **Selected text:** The browser copies the selection instead, even if it’s outside the row.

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

## Keyboard access

The shortcut acts on the current row only when KeyValue itself has focus. A highlight alone isn’t
enough. Links and editors keep their own keyboard behavior.

Control the [cursor](./t.ts) as shown above and keep keyboard navigation enabled. Give the row and
each enclosing group a nonblank ID unique among its siblings.

The button works without a cursor or row ID. If the shortcut is unavailable, offer the same action
through a visible, keyboard-accessible control.

## Confirmation

Return the actual write promise from the callback passed to `useAction`. Let failures reject;
otherwise a failed write can show as copied. If a slot can switch documents, put `key={documentId}`
on `DocumentRow` so a late result for the old document cannot appear on its replacement.

Without confirmation, omit `status` and handle failures in `onCopy`. See the
[Button guide](../Button/README.md) for sharing an action and its feedback.

## Placement

Leave 20px clear beyond the inline end of KeyValue (right in LTR, left in RTL). Existing padding is
enough if nothing clips or covers the button. Copy takes no space from the value.

With keyboard focus on KeyValue, the current row reveals Copy when the pointer is outside the
component. On devices without hover or with a coarse pointer, Copy stays visible. The target is 20px
wide and only as tall as the row; check that it is large enough for your users.

## Selection and reorder

In reorder mode, links and controls keep their own gestures. To select text with the mouse instead
of dragging, start on a value with `userSelect: 'text'` or a key with `keySelectable` enabled. Drag
from a non-selectable label or empty space.
