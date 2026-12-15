# KeyValue row Copy

Add `copy` to the row that needs it. Here the value is a short linked ID, while Copy writes the full
URL:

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
  return <KeyValue.UI items={[row]} />;
}
```

Key the confirmation owner by document ID when reusing the same slot for another document. For Copy
without confirmation, pass an `onCopy` that handles its own failures and omit `status`.

Copy reserves inline-end space only on the rows that opt in. The control does not set the row
height; values allowed to wrap can reflow in the remaining width. On touch the icon is visible
without hover, but a dense single-line row may be too short for a comfortable touch target. Use this
compact placement only when the available target size suits the host.
