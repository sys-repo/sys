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

Compose `Button` for an icon action so it inherits the same focus ring, Tab order, and press
behavior. Use `Buttons.Copy` for a copy action. `onCopy` owns the payload and the clipboard write:

```tsx
import { Buttons } from 'jsr:@sys/ui-components/react/buttons';

<Buttons.Copy aria-label='Copy event #12' onCopy={() => navigator.clipboard.writeText(safeText)} />;
```

Without `onCopy`, Copy is disabled and skipped by Tab. Return the clipboard write promise, or await
it and let rejection propagate. Copy ignores repeat presses while the handler is pending and shows a
tick only when it fulfills. On failure, there is no tick; the visually hidden live status reports
“Copy failed” without the payload. You can retry.

If a row can change which event it represents, key Copy by event ID so an earlier write cannot put a
tick on the replacement row. The accessible name defaults to “Copy” and stays the same during
feedback. `size` sets the square SVG viewport in CSS pixels (default 16); use `style` to enlarge the
hit area independently.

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

Both `Buttons.Copy` and `Buttons.Disclosure` accept an optional `tooltip` for the browser’s hover
hint. It doesn’t replace the accessible name.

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
