@sys.ui-components
keyvalue-keyboard-reorder.plan.md
- [x] a03ea9737 refactor(KeyValue): resolve adjacent moves through the controlled reorder model
- [x] cfff53453 feat(KeyValue)!: move items with Option or Alt and navigate blocks with PageUp and PageDown
- [x] ce2f746eb feat(KeyValue): keep the current item moving while the reorder shortcut is held
- [x] 9d822090c fix(testing): report missing CHROME_BIN consistently across browser proof launchers
- [x] dd95d86a8 test(KeyValue): preserve mounted counter state through held reorder and reversal
- [x] 7dec16764 fix(ui): restrict configuration divider insertion to a fresh press at the focused visible root
- [x] cbeffb3c5 test(ui): verify keyboard reorder across Switches and InfoPanel

## Move the item, not the cursor

**↓ browses to the next item. Option + ↓ takes the current item with you.**

The cursor identifies the item. Focus determines who may act. Keyboard and pointer share the
[reorder model](../../../code/sys.ui/ui-components/src/ui.react/ui/KeyValue/u/u.reorder.ts).
The host adopts an order by rendering `onChange({ next })` as `items`. The existing keyed
[Motion list](../../../code/sys.ui/ui-components/src/ui.react/ui/KeyValue/ui/ui.Reorder.tsx)
shows the change without delaying the next move.

## Interaction contract

- **↑/↓** browse navigable siblings. Home/End and Command + ↑/↓ (Ctrl elsewhere) go to the edges.
  PageUp/PageDown move to a block edge, then across a standalone `hr`. Leave native paging alone
  unless the focused root has a local current item, two reachable blocks and a different destination.
- **Option/Alt + ↑/↓** exchange one physical neighbour without wrapping. For `[A, hr, B]`, moving A
  down proposes `[hr, A, B]`. Titles, spacers and whole groups occupy positions. A nested child
  cannot move its parent. A row-owned divider travels with its row.
- Resolve the direct current item by reference. Cursor and reorder IDs may differ; both must stay
  with the item. Keyboard movement emits no cursor request, arrival flash or drag callbacks.
- Only an enabled, focused browsing root with a valid reorder model and callback owns the chord.
  Respect cancellation, composition, selection, controls and nested roots. Consume an owned edge
  without scrolling. An accepted pointer press excludes keyboard moves in overlapping roots until
  release or cancellation, including before drag starts.
- A fresh press starts or reverses a hold. Native repeat uses the latest rendered order, even if
  the host declines, delays or normalizes a proposal. Never queue moves or transfer a hold to a
  different item. Release, blur or loss of ownership ends the hold. A late keyup from the old
  direction must not interrupt reversal.

## Verification

The user verified the feel of held movement manually. The component tests check state and
rendered order, not animation timing:

- **KeyValue:** The Comprehensive specimen moves the edited counter twice and reverses back to
  its starting position. The counter stays at 43 with the same mounted controls, current row
  and root focus.
- **Switches:** Space toggles a switch, Option/Alt + ↓ moves it with its value, and Space toggles
  the same switch again.
- **InfoPanel.Config `fields`:** The title group moves as a unit. The emitted order excludes
  hidden fields.
- **InfoPanel.Config `items`:** Entering browsing with Option/Alt + Enter cannot also insert a
  divider. Insertion requires a fresh press at the still-focused visible root. The tests cover
  repeat after cursor adoption or insertion refusal, composition, hidden-root events and focus
  loss during capture. A newly inserted divider keeps its ID and remains current when moved
  across the title group.

The shared `CHROME_BIN` diagnostic is independent of KeyValue. No browser launcher is required
for these component tests.
