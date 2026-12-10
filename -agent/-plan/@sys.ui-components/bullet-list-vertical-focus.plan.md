@sys.ui-components
bullet-list-vertical-focus.plan.md
- [x] a7ede0943 feat(ui-components): add column-aware arrow navigation to BulletList

## Interaction

Arrow keys move keyboard focus without selecting or activating an item. Tab and Shift+Tab keep
normal document order. Enter and Space still activate through Button. No change to Escape or
Shift+Escape, list semantics, tab stops, focus paint, or caller-owned selection.

Use the current resolved column count and existing row-major placement. Disabled actions and
content cells occupy their slots but are neither sources nor destinations. Missing cells in the
last row are not destinations either.

- **Down / Up:** traverse a single column-major sequence of enabled actions. Down goes from top
  to bottom, then continues at the first enabled action in the next column in reading order. Up
  follows that sequence in reverse. Skip columns without eligible actions. Do not cycle from
  the end of the list back to the beginning. At either end, suppress the arrow's default scroll.
- **Left / Right:** inspect only the adjacent physical column. Go to the enabled action at the
  same row, or the nearest enabled action above that row in that column. If none exists, let
  the key go unhandled; do not search below or cross another column. Use the list's effective
  direction: the next source-order column is on the left in RTL. Apply the rule from the
  newly focused row each time; do not remember a preferred row.

With the numbered specimen at three columns (LTR):

```text
 1   2   3
 4   5   6
 7   8   9
10  11   ·
```

Down from 10 → 2, then Up → 10. Right from 10 → 11, Right again → 9, Left → 8. Down from
9 stays on 9 without scrolling. In RTL, Down from 10 still goes to 2; Left does what Right did in LTR.

## Ownership

`BulletList.UI` owns this behavior. `Dev.List` inherits it; no debug-panel key handler, new public
prop, grid role, or separate focus cursor. Work within the supported row-major layout; caller CSS
that reorders cells does not define a second navigation contract. Keep destination choice separate
from the DOM focus effect. Resolve against current items and columns after a rerender.

Handle only plain arrow keydown from this list's actually focused enabled action. Read focus
from the list's own document or shadow root, not from the shadow host's document. Ignore canceled
and composing events. Content descendants and nested lists own their keys, including unhandled
edges.

**Up/Down navigate or stop.** On a successful move, `focus()` lets the browser reveal the new
action; `preventDefault()` suppresses the arrow's separate scroll. Do not call `scrollIntoView()`
as a second step. At a vertical edge, cancel the key without refocusing or scrolling, including
when there is only one enabled action. An unsuccessful Left/Right remains unhandled.

## Proof

Automated verification passed at `067d8fba6`. From `code/sys.ui/ui-components`:

- `deno task test --trace-leaks ./src/ui.react/ui/BulletList ./src/ui.react/dev/m.List`:
  10 passed (51 steps), 0 failed. The specimen-control tests emitted React `act(...)` warnings.
- `deno task check`: passed.

Rendered-node tests cover focus, cancellation, selection, activation, tab stops, the numbered
three-column trace with the list styled LTR and RTL, skipped cells and columns, rerendered columns,
ignored events, and nested-list and shadow-root ownership. The DOM mock does not establish native
Tab traversal, inherited RTL, scrolling, or focus-ring visibility.

### Live DevHarness — verification not yet recorded

1. On **Numbered items**, use actual keys. At one column, Down from 1 goes to 2. At two
   columns, Down from 11 goes to 2, then Up returns to 11. At three columns, LTR, click
   item-5 and press Left, Down, Down, Down, Up, Right, Right, Left. The ring visits
   4, 7, 10, 2, 10, 11, 9, 8; the filled bullet stays on 5. Tab from 8 goes to 9;
   Shift+Tab returns to 8. Space selects 8. Tab past 11 to exit; Shift+Tab back through
   the list and past 1 to exit the other side. With RTL enabled, Down from 10 still goes
   to 2 and Up returns to 10; Left twice goes to 11, then 9.
2. On **Focus scrolling**, start with A selected and focused and B offscreen. Up stays on A
   without scrolling. Down reveals B's ring; after the reveal settles, another Down keeps focus
   on B and leaves the scroll position unchanged. Up reveals A's ring. Neither action fires
   and A stays selected.
