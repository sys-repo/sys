# Button

Use `Button` for an action, `Anchor.Button` for an inline action styled like a link, and `Anchor.UI`
or `Anchor.Link` for navigation. Use a native submit button to submit a form.

```tsx
import { Button } from 'jsr:@sys/ui-components/react/button';

function EditAction(props: { onEdit: () => void }) {
  return <Button tone='accent' onClick={props.onEdit}>Edit</Button>;
}
```

`tone='accent'` gives an available action a blue label at rest without forcing hover or adding a
fill. Disabled and inactive actions leave the tab order and do not activate.

## Specialized actions

Supply a zero-argument `onCopy` to write what should be pasted. The payload is independent of what
you display: a short ID can copy a full URL.

```tsx
import { Buttons } from 'jsr:@sys/ui-components/react/button';

const writeUrl = () => navigator.clipboard.writeText(documentUrl);
<Buttons.Copy.Confirmed aria-label='Copy document URL' onCopy={writeUrl} />;
```

- `Buttons.Copy.UI` calls `onCopy` on each activation and can present a supplied `status`. It does
  not block repeat presses or await the callback. The caller handles throws and rejections.
- `Buttons.Copy.Confirmed` owns the attempt and presents its status. Return the actual write promise
  and let failure propagate to this owner. Success shows a brief tick. The live region reports
  “Copied” or “Copy failed”, never the payload. You can retry after failure.

Without `onCopy`, these controls are disabled and skipped by Tab. Their accessible name defaults to
“Copy” and stays stable. `size` sets the icon viewport (16 CSS px by default); use button styling to
set padding or a minimum target size.

When the label and icon are one action, put both inside one `Button`. `Buttons.Copy.Glyph` is
decorative: it shows a tick on success but does not activate or announce. The button owns the
accessible name, focus, and press feedback. Use `useAction` for confirmation and let the host
provide one live region.

```tsx
import { Button, Buttons } from 'jsr:@sys/ui-components/react/button';

function CopyUrl({ documentUrl }: { documentUrl: string }) {
  const writeUrl = () => navigator.clipboard.writeText(documentUrl);
  const { activate, status } = Buttons.Copy.useAction(writeUrl);
  return (
    <>
      <Button onClick={() => void activate()}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          Copy URL <Buttons.Copy.Glyph status={status} />
        </span>
      </Button>
      <span role='status'>
        {status.kind !== 'idle' && (
          <span key={status.id}>{status.kind === 'copied' ? 'Copied' : 'Copy failed'}</span>
        )}
      </span>
    </>
  );
}
```

Distinct entry points can share the same `activate` and `status`. Use one live region for the
result: either the host’s or a `Buttons.Copy.UI` with `status`, not both. Calls during a pending
write join that attempt. Awaiting `activate()` means the outcome was handled, not that the write
succeeded. If the write is optional, disable each trigger when it is unavailable.

If a row changes from document A to B, key `Buttons.Copy.Confirmed` or the component calling
`useAction` by document ID so A’s late result cannot appear on B.

Use `Buttons.Disclosure` when a chevron button lets someone show or hide a section. The chevron
points toward the end of the line when closed and down when open. The button requests a change; the
caller decides whether to apply `e.next` and renders the content separately.

```tsx
<Buttons.Disclosure
  aria-label='Activity history'
  expanded={expanded}
  onToggle={(e) => setExpanded(e.next)}
/>;
```

Use the section’s name as the button’s `aria-label`. If the section has an ID, pass it as
`aria-controls`.

The Copy and Disclosure buttons accept an optional `tooltip` for the browser’s hover hint. The hint
doesn’t replace the accessible name.

## Keyboard focus

Both tones share the Anchor family's font-relative keyboard ring. It reserves no space. While a
control has keyboard focus, browsers with CSS anchor positioning can draw a compact ring around one
unclipped box. The built-in treatment uses the root outline for wrapped links, self-clipping
controls, caller-named CSS anchors, unsupported browsers, and forced colors. Leave clearance at
scroll-container edges: an ancestor can clip either outline.

Check the **settled** outline, not just its arrival: the built-in resting color falls below 3:1
contrast on white and Dark surfaces. To adjust its color without replacing reduced-motion or
forced-colors handling, set `--sys-button-focus-rest` on the root. Use `--sys-button-focus-accent`
for the arrival color. For geometry, `--sys-button-focus-width` and `--sys-button-focus-offset`
accept CSS lengths; `style.borderRadius` controls the corner shape. Use `focusBounds='control'` to
outline the whole button.

A custom `style[':focus-visible']` replaces the entire treatment. Use it only when you also provide
a visible keyboard indicator that works with reduced motion and forced colors.
