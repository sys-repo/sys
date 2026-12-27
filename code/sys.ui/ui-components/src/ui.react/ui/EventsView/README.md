# EventsView

Use `EventsView.UI` for a standalone summary and history. Use `EventsView.Value` for a count and
expandable list inside an existing row. Only the standalone view offers Copy.

```tsx
import { EventsView } from 'jsr:@sys/ui-components/react/event';

const items = [
  { id: 'a', kind: 'opened' },
  { id: 'b', kind: 'closed' },
  { id: 'c', kind: 'opened' },
];

<EventsView.UI items={items} tail={2} getOccurrenceKey={(event) => event.id} copy />;
```

Supply events oldest first. The count opens history newest first: `#3 opened`, then `#2 closed`.
**Copy all events** writes `opened\nclosed\nopened`, even when history is closed. **Copy event #3**
writes `opened`. To change the output, pass a [writer](./t.ts) instead of `true` and return its
write promise.

Keep the same array between updates to preserve Copy all feedback. Replace it for a new snapshot.
Use an occurrence ID, not `kind`, to keep the current row and individual Copy feedback when an
occurrence moves within the visible history.

With Copy enabled, leave 20px clear **outside** the viewer on the right (left in RTL). The buttons
do not reduce the width available to the rows.

## Keyboard

With Copy enabled, the summary and history are separate tables. Focus a table and press ↓ or Enter
to start browsing. Command+C (Ctrl+C elsewhere) copies the current row of the focused table.
Selected text takes precedence. [KeyValue](../KeyValue/README.md#copy-a-row) handles row Copy; the
icons are not Tab stops.

On the count, → opens history and Esc returns to the summary for Copy all. On the history table, ←
closes history and returns focus to the count. If you control `disclosure`, apply the requested
change in `onToggle` to accept it. On a link, Enter follows the link instead of copying it.
