@sys.ui-components
bullet-list-content-and-keyvalue-focus-return.plan.md
- [x] b638d0480 docs(ui-components): distinguish custom BulletList labels from standalone content
- [x] 05fc99c8c feat(ui-components): flash the KeyValue outline on click focus return to a current row

## 1. BulletList: same content, different interaction

In **Example list**, use the same non-interactive React node in two places: `production.label`
inside an action, and `render()` in a standalone content cell. Use the visible words **custom
content** rather than **dummy** or **render override**. Keep the pig as decoration, hidden from
assistive technology. Name the shared node `customContent`. Keep the existing red footprint:
fill the available width, with a one-line minimum height. Only the contents are 10px, italic
and 0.8 opacity. Do not turn these specimen styles into component defaults.

Lead the [item types](../../../code/sys.ui/ui-components/src/ui.react/ui/BulletList/t.ts) with the caller's choice:

- **Action:** supply a non-interactive `label` node to replace the label, not the bullet or
  button. The button owns focus and activation; callers own selection and must supply a
  non-empty accessible name. Preserve the literal ID fallback for absent/null labels and
  the existing limits on string formatting. A node is a value, not a render callback.
- **Content:** `kind: 'content'` supplies one grid cell outside any row button. Its descendants
  own their interaction. A cell need not span a row. No new render prop or keyboard handler.

Proof: in the [specimen test](../../../code/sys.ui/ui-components/src/ui.react/ui/BulletList/-test/-spec.test.tsx), find the button by `custom content`, not the emoji. Verify the other instance is outside the button. With one column, ArrowDown from `localhost` focuses the custom label's button without changing selection; Enter selects `production`. In the harness compare the label-width and cell-width boxes at one and two columns.

## 2. KeyValue: announce focus return, not selection change

The screenshots show **EventsView history**, not BulletList. Its [Browse component](../../../code/sys.ui/ui-components/src/ui.react/ui/EventsView/ui.History.tsx) supplies a controlled cursor to `KeyValue.UI`. A current row can remain highlighted while DOM focus is elsewhere. The cue identifies the table that just regained focus; it does not select the row again.

The keyboard precedent is `a6c93b074`. There are two relevant conditions: the [root focus handler](../../../code/sys.ui/ui-components/src/ui.react/ui/KeyValue/m.Cursor/u/u.affordance.ts) supplies return ink only when the root itself receives focus with a local current row and matches `:focus-visible`; the [root style](../../../code/sys.ui/ui-components/src/ui.react/ui/KeyValue/u/u.rootStyle.ts) uses [FocusStyle](../../../code/sys.ui/ui-components/src/m.style/m.FocusStyle/m.FocusStyle.ts), which also activates the outline animation through `:focus-visible`. Removing the handler check alone would not paint a pointer-focused outline. The [row click path](../../../code/sys.ui/ui-components/src/ui.react/ui/KeyValue/ui.item/u.cursor.ts) already returns focus to the root without emitting a cursor change when the target is current. The [row arrival cue](../../../code/sys.ui/ui-components/src/ui.react/ui/KeyValue/m.Cursor/u/use.arrival.ts) is a different effect; leave it alone.

- Preserve Tab and Shift+Tab return. Also show the same default blue outline once when clicking
  back into a navigable KeyValue gives its root DOM focus with an already-current local row,
  even when `:focus-visible` is false. Fade only the outline to transparent. Retain the
  focused row fill. Clicking the current row must not emit a change or replay its arrival cue.
- Key the feedback to **gaining root focus**, not to every click, Enter or arrow. A repeat
  click while the root remains focused must not replay it. Do not steal focus from a child
  control. Preserve existing first-entry, row retargeting, Escape, and no-current keyboard
  ring behavior. Do not change EventsView, BulletList, or the global pointer-focus policy.
- Reuse the shared outline geometry, ink and timing. Respect caller-owned focus/animation
  styles, reduced motion and forced colors. Do not add a second overlay, a public prop or
  another tab stop. Cover the static and reorder roots, which share the focus handlers.

Proof: extend the [cursor affordance test](../../../code/sys.ui/ui-components/src/ui.react/ui/KeyValue/-test/-ui.cursor-affordance.test.tsx) (it currently expects no return ink when `:focus-visible` is false) and use the real row click path. Assert root focus, unchanged current target and no duplicate change; check an interactive descendant and a repeat click. A CSS variable in a DOM mock does not prove an outline was painted.

In the **Large mixed set** history, expand the count, Tab to the table, press Enter then Down
to make event 999 current. Tab away and Shift+Tab back as the reference. Leave again and
primary-click the text of 999. Verify one blue outline around the **history table**, fading
to zero while 999 stays current. Repeat after another blur. Inspect the actual outline during
arrival and after settling in a browser; no row movement, extra activation, or permanent
pointer ring. Preserve the existing accessibility preference behavior rather than requiring
an animated or transparent outline in forced colors.

Run from `code/sys.ui/ui-components` for the respective steps:

```sh
deno task test --trace-leaks ./src/ui.react/ui/BulletList
deno task test --trace-leaks ./src/ui.react/ui/KeyValue
deno task test --trace-leaks ./src/ui.react/ui/EventsView
deno task check
```
