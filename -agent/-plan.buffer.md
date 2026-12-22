@sys.ui-components
event-view.plan.md
- [x] e139fc230 chore(ui-components): scaffold EventView with the @sys/tmpl UI template
- [x] a1b2b1574 refactor(ui-components): route specimen Dev controls through the UI test barrel
- [x] 3a4410398 refactor(tmpl): supply Dev from the generated package UI test barrel
- [x] 0f80bc5d2 refactor(specimens): source Dev from package UI test barrels
- [x] 28b3ff3b4 refactor(passkey): retain callback occurrences in the pure specimen
- [x] 55991a168 refactor(ui-components): rename the EventView scaffold to EventsView
- [x] 80c40cc79 refactor(tmpl): drop the unused DEFAULTS alias from UI scaffolds
- [x] 5bce8faaa feat(ui-components): add Anchor.Button for inline actions
- [x] bdc01fe39 feat(ui-components): render supplied events with count and list modes
- [x] 1b7fba0a2 feat(ui-components): forward aria-expanded and aria-controls on Button
- [x] db9fb57e7 fix(ui-components): align the KeyValue.ActionButton focus ring with its filled edge
- [x] 0a7b77610 feat(ui-components): support host-owned EventsView disclosure
- [x] 0804336f7 refactor(ui-components): use canonical CSS edge types
- [x] 7ce48cb42 refactor(ui-components): migrate remaining Style and WebFont aliases
- [x] fcaa7f92e feat(ui-components): share KeyValue.EmptyValue across absent-value readouts
- [x] 6b4495efe refactor(ui-components): resolve KeyValue cursor targets directly during row rendering
- [x] a5f30a6d3 fix(ui-components): strengthen the shared settled focus outline
- [x] 79db0d8e9 feat(ui-components): show KeyValue root focus and allow arrow entry without a current row
- [x] 27329fc85 fix(ui-components): inherit the shared stroke style in compact focus outlines
- [x] 85fef99fb fix(ui-components): preserve link focus outlines in truncated KeyValue cells
- [x] 1f775e15e fix(ui-components): resolve compact focus outlines in the control's inline direction
- [x] 9e69981f2 refactor(ui-components)!: remove Buttons.Icons.Tools and use Dev.List in the specimen
- [x] 2ad2371f0 chore(ui-components): scaffold Button.Copy with the @sys/tmpl UI template
- [x] 506da25a2 feat(ui-components): add Button.Copy with confirmed clipboard feedback
- [x] cec2c3d9c feat(ui-components): add Buttons.Disclosure for controlled icon-only disclosure
- [x] 9e59b4845 fix(ui-components): keep KeyValue table columns aligned during cursor movement
- [x] a6c93b074 feat(ui-components): briefly show the KeyValue focus ring on keyboard return to a current row
- [x] c1d72a5c2 feat(ui-components): allow key text selection to be set independently in KeyValue
- [x] 3c804927f refactor(ui-components): extract the decorative disclosure chevron
- [x] 21942d0ee feat(ui-components): disclose full-width EventsView history from the count
- [x] c7b35be02 feat(ui-components): mark omitted older EventsView rows
- [x] aded3a236 feat(ui-components): open and close EventsView history with arrow keys
- [x] 067d8fba6 feat(ui-components): show overflow hints on plain KeyValue text
- [x] 81a50f4a7 feat(ui-components): let Left close focused EventsView history regardless of row selection
- [x] 3eda097b2 fix(ui-components): distinguish focused and remembered KeyValue rows with color
- [x] 924068528 refactor(ui-components)!: remove EventsView list mode
- [x] 43bc90290 feat(eventsview): divide adjacent history rows
- [x] [keyvalue-row-copy.plan.md](./keyvalue-row-copy.plan.md)
- [ ] feat(ui-components): offer host-owned Copy all for supplied EventsView events
- [ ] feat(passkey): use EventsView in the Action callbacks readout
- [ ] test(ui-components): prove entry and one-level return across composed KeyValue roots

## Where to resume

Resume with standalone [EventsView Copy all](#copy-all--optional-whole-set-action). Use the
[KeyValue row action](./keyvalue-row-copy.plan.md#landed-baseline) on the events summary row.
Leave embedded `.Value` unchanged.
Land the [Passkey consumer](#first-consumer-action-callbacks) before testing
[composed KeyValue roots](#composed-keyvalue-roots-entry-and-one-level-return).
EventsView is the first stress test, not the specification for every KeyValue.

**Parked here, off the critical path:** [test separate Copy and Navigate targets on linked labels](#linked-labels-test-copy-and-navigate-as-separate-targets);
[fix DevHarness platform shortcuts](#follow-on-cleanup-devharness-navigation-shortcuts).
Neither blocks adoption or the navigation proof.

### KeyValue cursor geometry — before viewer adoption

In the Scotty/WebKit history specimen, three plain rows started with their values 22.1 CSS px
from the table edge. After Enter and repeated ↓, visited rows moved to 124.8 and 126.3 px while
the parent tracks stayed unchanged. On a copy of that table, inserting an absolutely positioned
arrival-cue element under one row subgrid reproduced the shift; changing the fill alone did not.
Removal did not restore the visited row. This isolates a trigger in WebKit, not a diagnosis of
all grid engines. The measurements identify the regression, not desired column widths.

Reproduce first in standalone WebKit with a `KeyValue.UI` table, three addressable rows and
unequal text widths. Focus the root and send Enter → ↓ → ↓ → ↑ → Escape. Measure every value
cell's root-relative start against its own baseline during the flash, after it settles, after
moving away and after clear. Also verify the flash appears and fades, the settled highlight
remains until clear, and the focused root regains its outline. Fix the shared
[KeyValue item shell](../../../code/sys.ui/ui-components/src/ui.react/ui/KeyValue/ui.item/ui.ItemShell.tsx);
cover static and motion-backed table paths, including reorder. DOM markers alone cannot prove
geometry. Do not disable the cue in EventsView, impose fixed column widths, or force reflow.

**Standalone proof:** the KeyValue **Cursor alignment** sample reproduced the displacement in
WebKit: all three value cells started at 22.125px; after Escape they were at 121.09px, 124.77px
and 126.28px in the timed run. With the cue painted on the existing shell instead, the
[browser check](../../../code/sys.ui/ui-components/src/ui.react/ui/KeyValue/-spec/-u.checkCursorAlignment.ts)
measured 22.125px for every value cell at all 13 checkpoints in each of static, projection and
reorder modes. It verified a fading tint, settled row fill, retained root focus and restoration
of the root focus style. The automated Scotty pane did not show `:focus-visible` in the green
run; a foreground Tab → browse → Escape check still needs to confirm the visible outline.

**Mixed-content follow-up:** the same sample now keeps rows `3`, `2`, and `1` and inserts a
custom two-line `id` card between `2` and `1`. One render-mode control selects static,
projection, or reorder; controls that do not apply to this preset are hidden. The probe measures
marked value cells and checks the computed row gradient at controlled times so a late frame
cannot skip the flash. In Scotty/WebKit, all four value starts stayed at 24.5625px at all 16
checkpoints in each mode, including Enter → ↓ → ↓ → ↓ → ↑ → Escape. The `id` row was 37.84px
tall; the text rows were 14.84px. Suppressing the gradient, forcing a constant tint, and moving
just the `id` value cell each made the probe fail. Nested key markup and a 275ms frame delay
still passed. These runs did not verify a visibly painted focus ring: use physical Tab before
Enter and look for the ring again after Escape. This is browser evidence from the worktree,
not a build of the independently isolated commit.

### KeyValue keyboard return — after the geometry fix

In Cursor alignment, browse row `3`, Tab to the debug panel, then Shift+Tab back to the root.
[Root browsing](./keyvalue-row-copy.plan.md#rows-and-controls) resumes on row `3` without another
Enter or arrival. Check the fading return outline (`a6c93b074`) and reduced motion.

### Two independent upstream changes

- **Text selection:** `KeyValue.UI keySelectable={false}` suppresses key text selection, not
  cursor entry, navigation or copying value text. Leave omitted behavior and per-row value
  `userSelect` intact in table and spaced layouts. In standalone WebKit, drag across the key
  and value separately and inspect the selection (no clipboard write); compare false with omission,
  then enter, move and clear the cursor. Summary keys and ordinals opt in at viewer adoption.
- **Disclosure:** extract the pointer-inert animated glyph from `Buttons.Disclosure` without
  changing its public button contract. In standalone `Buttons.Disclosure`, require one control
  with a present, pointer-inert, accessibility-hidden glyph. Activation requests one toggle;
  refusal leaves orientation unchanged. Verify inline-end when closed in LTR and RTL, down when
  open, and no animated transition under reduced motion. The viewer later uses just the glyph.

The arc omits one leading ASCII space from each raw Git subject at `28b3ff3b4`, `6b4495efe`, and `a6c93b074`.
The hashes and the rest of their subjects are unchanged.

## Shared focus outline

Keep the default ink change to `m.FocusStyle/{u.outline.ts,t.ts,-test/-.test.ts}`. Button and
Anchor already consume it without the KeyValue root changes. A stronger resting blue does not
establish 3:1 contrast or repair an ancestor that clips the outline.

In a separate follow-on, make [`registerBox`](../../../code/sys.ui/ui-components/src/m.style/m.FocusStyle/u.controlFocus.ts)
inherit `outlineStyle` from the focused root instead of repeating `solid`. Keep reading width from
the token: the root deliberately sets its own outline width to zero while the child paints.
Prove the distinction with a non-solid stroke on compact and fallback controls; check width,
offset, caller replacements, reduced motion and the forced-colours root outline. Do not migrate
track-coloured switch halos or field borders: they convey different states.

## Keyboard entry belongs to KeyValue

DOM focus and a current row are distinct. Tab to a cursor-wired root with no current item: show
table focus without selecting anything. With entry and keyboard navigation enabled, Enter or ↓
requests the first addressable item; ↑ requests the last (`cursor:navigation`). Enter on a current
group requests its first addressable child. Neither step activates a row control. The host owns adoption. No target means no request and no key consumption. If the host clears the
model while the root retains focus, restore the table cue and allow entry again. A current target
belonging to a different table is not a host clear. Preserve active navigation, Option+Enter,
native Tab/Shift+Tab and descendant controls. No global handler.

Use the shared `FocusStyle` keyboard halo in both render modes. The table needs more clearance than
a compact button: a 3 CSS px outer gap, 2 CSS px stroke and 3 CSS px corners, without moving its
contents. `FocusStyle.outline` owns arrival and resting ink for both table and button. Customize
clearance, not the palette: no local rest alpha or substitute colour. The shared resting ink is
about 2:1 on the standard surfaces; matching inks is not 3:1 contrast acceptance. Keep shared motion timing,
reduced-motion and forced-colour behavior, and caller focus overrides. No text measurement, new
element, timer or consumer opt-in.

**Acceptance:** the static/reorder recovery test must fail if the root cue disappears, even if
arrows still work. In the comprehensive specimen, enable the cursor with no current item. From a
preceding control use **Tab → ↓ → Esc → ↑ → Tab → Shift+Tab**. See table focus with no selection,
then `Video Stream`, the returning halo on the same focused root, then `action` without activating
Save. Check native traversal to neighbouring controls, a perceptible fade, and all four settled
edges without clipping or shift in Light/Dark × static/reorder. On a first-item group, press Enter
twice: the group, then its first addressable child, should become current. The earlier Chromium
interpolation check used the superseded tint; it is not acceptance of the current paint.

In the shared-cursor specimen, Chrome confirmed the host reset and independent cursor/Save counts
in static and reorder modes using scripted focus and keys. The dark-theme keyboard walkthrough
showed A’s ring while B retained `status` with zero requests; on B, Esc restored the ring and
Enter restored the row highlight. This does not verify the row highlight in forced colors.

## Generated links in truncated KeyValue cells

With truncation on, clipping the outer text cell hid the fallback outline even for a link that
fit. [`Cell`](../../../code/sys.ui/ui-components/src/ui.react/ui/KeyValue/ui/ui.Cell.tsx) now leaves
the generated link's parent unclipped and passes `truncate` to `A`. KeyValue supplies the width cap
and alignment; Anchor owns the link ellipsis. Plain cell text still truncates in the cell.

**Browser proof:** in the dark Anchor Focus comparison, both the fitting and ellipsized KeyValue
links showed all four settled edges; Tab and Shift+Tab moved between them without shifting the rows.
A separate scripted Chromium check confirmed that adjacent blank space did not hit the short link in
either table or spaced layout. This does not verify paint in forced colors.

## Compact focus in mixed text directions

[`registerBox`](../../../code/sys.ui/ui-components/src/m.style/m.FocusStyle/u.controlFocus.ts)
uses `self-start` and `self-end` for the compact ink's inline edges. The previous container-relative
edges could collapse the ink to zero width while suppressing the root outline. `useFocusBox` checks
the exact inline declaration before mounting ink, leaving the root outline if it is unsupported.
Block-axis geometry, wrapping, hit targets, caller focus overrides, and link-owned ellipsis are
unchanged. The host-clipping comparison is separate.

**Browser proof:** Chromium 157 reproduced zero-width ink before the fix. Both mixed-direction
links and the RTL box control had ink on both sides after the fix, with unchanged control bounds
and ordinary LTR geometry. Simulated rejection of the declaration kept the 2px root outline and
mounted no ink. In **Anchor → Link comparison → RTL container / 12px host**, the dark-theme
Shift+Tab walkthrough showed all four settled edges with no visible reflow.

The follow-up at `69ddd8543` requires an outline in custom `FocusStyle` forced-colors recipes and
reserves child indicator opacity for activation. It did not change browser paint or verify the
KeyValue forced-colors handoff. EventsView inherits KeyValue's focus treatment without a recipe.

## Buttons.Icons tidy before the Copy scaffold lands

Use `Dev.DebugPanel.Title`, a single-select `Dev.List` for Close, Tick, Face, MicOn, MicOff and
Settings, then the template's debug toggle, `(reset)` and object readout. Keep subject and picker in
sync. `Buttons.Icons.Tick` uses the existing Material `Icons.Check` glyph and sits immediately after
Close. It is a plain action preset, not clipboard feedback.
Use Dark / debug off / Close as reset defaults. Keep theme and debug as shared preferences; keep
the sample choice local to the opening. Ignore legacy stored `show` (especially `Tools`): opening
must never attempt to render an undefined component. Check pointer and keyboard selection, reset,
and reopening without reset; resetting one host's sample must not change another's.

Remove `Tools` from the icon-button runtime set and its public type, not just the picker. In the
Canvas.Project specimen, use `Buttons.Icons.Close` for the existing close-editor action; preserve
its handler, size and placement. No change to generic Button, the other presets, or the underlying
icon collection. Check the component and consuming package, and verify the editor still closes.
Keep the Copy scaffold, its registry entry and type export out of this commit.

## Two controls before the history table

The `@sys/tmpl` scaffold landed as `Button.Copy` at `2ad2371f0`. The public family spelling is
`Buttons.Copy`. Align the specimen display name and module directory. Keep the existing registry
key because DevHarness hashes it into the specimen URL; keep its position immediately after `Button`.

### Buttons.Copy — caller writes, Button owns interaction

Planned `feat(ui-components): add Buttons.Copy with confirmed clipboard feedback` landed in
`506da25a2`. The commit subject uses `Button.Copy`; the public API is `Buttons.Copy` only.

Expose `Buttons.Copy` from `@sys/ui-components/react/buttons`, beside `Buttons.Switch`. Declare
`Copy` on `t.Buttons.Lib` and wire it to `CopyButton.UI` in `m.Buttons.ts`. Restore the plain
`Button` export from `@sys/ui-components/react/button`: no `Object.assign`, import of Copy, or
`Button.Copy` alias. Copy consumes the base Button leaf through its local `common.ts`; the base
never imports a specialization. Use the plural family import in the specimen, docs, and public
export test. Verify `Buttons.Copy === CopyButton.UI` and `Buttons.Button.Default === Button`.

Keep exact pixel sizing and the preset refactor in this Copy commit. Copy and `Buttons.Icons`
compose the same base `Button`. Share only a private decorative glyph renderer: `Glyph: t.IconRenderer`
and `size: t.Pixels`. Neither specialization imports the other. No public `IconButton`, Button-prop
proxy, or second focus policy.
`size?: t.Pixels` sets the square SVG viewport, not padding, root bounds, or hit area. Copy defaults
to 16; presets keep 20. Pass any supplied pixel size through unchanged, including 18 and 27.

`onCopy(event): Promise<void>` owns projection, formatting, and clipboard IO. Return the actual write
promise. Copy ignores repeat activation while pending; it does not queue requests or disable the
focused Button. On fulfillment, swap only the glyph and announce “Copied”; on throw or rejection,
announce failure without the payload, show no tick, and allow retry. Clear feedback after the timeout.
Keep the live region mounted and replace its message child per settled write, even when the text is
identical. Key the control by occurrence so a retired request cannot acknowledge its replacement. Keep the accessible name
stable (default “Copy”, or e.g. `aria-label='Copy event #12'`). No visible caption, clipboard read,
`copied` prop, timer API, or imperative reset.

**Two regressions to close in this step:**

- Pass raw ordered style inputs (debug style first, caller style last) to `Button`. Precomposing with
  `css(...)` can erase an explicit focus clear during padding normalization. Test Copy against plain
  Button with `{ Padding: 4, ':focus-visible': undefined }` and with a visible custom outline. Copy
  requests `focusBounds='control'`; presets retain Button’s existing default and caller overrides.
- Forward Copy’s supported inputs explicitly, not `...props`. A structurally typed spread containing
  an extra `label` link must produce no caption or link: one named focusable Button, one callback.
  Glyph-only inputs must not reach Button. Leave `@sys/ui-css` unchanged.

**Acceptance:**

- Render just Copy inside the DevHarness trace lines. Offer 14, 16, 18, 20, 22, and 36 in the debug
  panel; these are examples, not allowed values. Check SVG width and height at 27 too. Measure the
  intrinsic root and a caller-enlarged root separately; neither should shift on success.
- Verify both Canvas.Project Close consumers: `EditorPanel` keeps an 18px glyph on the root at
  top 7/right 8 and closes the editor; `HostCanvas` keeps its default 20px glyph at top 4/right 5,
  hides the canvas, and increments redraw once. Compare root and glyph bounds, pointer hits at the
  edge and just outside, and settled keyboard focus before/after the extraction.
- In Light and Dark, start with the debug panel's theme control focused: Shift+Tab to Copy,
  press and release Space, wait for feedback to clear, then Tab back to theme. Check one activation, one tab stop,
  and a visible settled ring on the same root. The specimen logs `console.info('⚡️ onCopy:', e)`
  and returns the write promise. Test pending, fulfillment, rejection, retry, timeout, and keyed
  replacement with a deferred callback. Separately observe a real user-initiated write and a failed
  write followed by a successful retry in the specimen. No clipboard readback; a click log proves neither outcome.
- Use `Icons.Copy.Basic` at rest and `Icons.Copy.Tick` after success at every size. The size ladder
  did not justify a second success glyph. Check the live transition at 14px; no cutoff or size variants.

**Proof:** the package suite passes the public wiring, focus clear/replacement, and extra
linked-label checks (158 tests). In headless Chromium, the 14px intrinsic root and the
27px glyph in a padded 35px root did not resize on tick or reset; automated Tab/Space used a
controlled promise, not the clipboard. Both real Canvas Close consumers kept their baseline bounds,
offsets, and inside/outside edge hits; after extraction both showed a computed settled focus outline,
and edge presses closed both panels with one canvas redraw. No Canvas source changed. The operator
confirmed Shift+Tab/Tab and saw a success tick after Space on the real clipboard specimen. A
Light/Dark matrix and a browser-generated rejection followed by a successful retry were not
verified; automated tests cover callback rejection and retry.

The repeated-failure regression observed no mutation in the mounted live region on a second
synchronous throw before the change. With a keyed message child, both failures publish updates
without a tick or payload, and a third successful attempt shows the tick on the same focused
control. This proves DOM publication, not screen-reader speech.

### Buttons.Disclosure — separate follow-on

**`Buttons.Disclosure` is the twisty, not the panel.** The existing tree chevron decorates a tree
item; `EventsLabel` already wires a labeled disclosure; neither is a reusable icon-only control.
Use the existing chevron, pointing toward inline-end when closed and down when open:
`<Buttons.Disclosure aria-label='Activity history' expanded={open} onToggle={(e) => setOpen(e.next)} />`.
Report `aria-expanded` from the supplied value, forward `aria-controls` only when provided, and emit
`{ next: !expanded }` once on activation. If the owner declines, neither the glyph nor the ARIA state changes.
Copy and Disclosure inherit `tooltip` from Button and forward it to the root HTML `title`.
No local expansion mirror, panel mounting, focus movement, ObjectView dependency, or `aria-pressed`.

Both controls are named icon-only actions that do not submit forms. Copy composes the callable
`Button` for focus and activation; do not implement a parallel native control. Revisit Disclosure’s
base against the same composition rule at its own step. Keep `<Button />` and its imports intact; expose the two concrete controls
once, not a second `Buttons.Icons` spelling or a new general button framework. Verify native Tab,
Enter/Space, disabled behavior, stable hit area and visible focus in both themes. Keep glyphs
hidden from accessibility APIs. DocumentId already uses copy/tick for an ID or URL and drag;
it and ErrorBoundary are precedents, not migrations. Leave the provisional width-group plan alone.

**Structure gate:** `m.mod.ui` fits a renderer with no controller or state adapter. The
`Buttons.Disclosure` module exposes its `UI` through the `Buttons` family only and reuses the
base `Button` and private `ButtonGlyph`. The specimen shows only the intrinsic button in both
states, without a sample panel or invented ID. Reopening resets expansion without resetting theme.

**Retained tests:** activation requests the opposite of the caller's state and leaves it alone;
opening the real specimen leaves only the icon button in the crosshairs. Button owns keyboard
and focus tests. Before the bare-specimen revision, isolated Chromium Tab skipped
the disabled control; Enter opened and Space closed with one request each and focus retained.
Light/LTR and Dark/RTL had a computed settled 2px outline, a stable 35px padded hit box with a
27px glyph, and correct closed/open orientation. This is computed style and hit evidence, not a
physical keyboard or paint-contrast check.

In the current Scotty specimen, scripted activation updated `aria-expanded` while the chevron
was still turning, then settled at 90° with the default 200 ms duration. The root stayed at 22×22
CSS pixels, and its `title` stayed on the button. This does not verify reduced-motion behavior or
native tooltip paint.

## Full-width history — standalone count mode only

Keep the two-row summary. Move the expanded history below it into a separate full-width panel in
the same `EventsView.UI` root. The default `events` label is plain text; render caller labels as
supplied. The count is the only viewer-owned trigger and controls a persistent panel ID. Hide the
panel and unmount the history when closed. Render a second `KeyValue.UI` with two real cells:
`k` is the right-aligned localized ordinal without a prefix; the number column itself indents the
event names. Replace the reserved 16px Copy gutter with a small 8px leading inset. Keep the
ordinal on the event baseline and quieter than the label, with no font-size change.
`1,000` means the 1-based position in the supplied oldest-first snapshot, not an occurrence key.
Let KeyValue's shared CSS `max-content` track fit the widest visible number; don't guess digit
widths, measure text to size the grid, or build an independent grid per row. `v` shows the event
name on one line with an ellipsis; custom JSX keeps its own layout and interaction. The
history starts below both summary cells and has its own compact gap. A long summary label must not
move it. No fake title row, whole-row renderer, or layout-only KeyValue API. List mode and `.Value`
keep their existing rendering.

- **Overflow hint:** on pointer entry over a plain-text event name, check the element that owns
  the ellipsis (`scrollWidth > clientWidth`). Set its HTML `title` to the full displayed text only
  when clipped; otherwise omit it. Clear it on pointer exit or when the label text changes so
  re-entry after resize or replacement uses the current layout. No title on the row or ordinal, no payload lookup,
  no scraping caller JSX, and no extra tab stop. This is a hover convenience, not keyboard or
  touch disclosure. In the real specimen verify clipped → fits → clipped on the same label and a
  custom link with its own title. Read only the hovered cell; no mount-time scan or row observers.
- **Specimen link:** the `link` renderer opts its `Anchor.UI` into `truncate` with `maxWidth: '100%'`
  and `verticalAlign: 'top'`, as for a generated KeyValue link. At 280px, verify a long link
  actually overflows and ellipsizes at the same one-line row height as a short one. Hit-test blank
  space beside the short link: it must miss. Tab to both and check all four settled focus edges,
  the full accessible name, caller title and original destination. Do not
  clip the whole cell or impose single-line layout on other callers' JSX.
- **Keyboard and focus:** summary and history are independent. Opening leaves focus on the
  disclosure control. Give history one root tab stop, not one per static row. Use normal KeyValue
  cursor wiring; no viewer shortcuts, cursor styles, global listener, or cross-table arrow bridge.
  Leave descendant controls' keys alone. If collapse removes focused history, return focus to the
  count when it survives; never steal focus from outside history. Inherit KeyValue's focus treatment;
  EventsView only needs to distinguish browsing from operating a control for history Left.
- **Occurrence continuity:** capture owns identity. Project a supplied stable occurrence key onto
  its row and preserve the current target only while the key resolves uniquely in the visible
  window. On loss, reset or eviction, clear without selecting a replacement. Keyless input remains
  browsable; positional targets are valid only within the same immutable snapshot. Never infer
  continuity from kind, object equality or row number. Check both the current path and
  [focused control identity](#keyvalue-row-focus--focused-versus-remembered).
- **Cost:** read the count and latest item directly. When open, slice the visible tail before
  projecting or reconciling rows. Do not copy or key 1,000 inputs to show five. Compare opening
  and arrow browsing with 5 versus 1,000 visible from that same input. Omitted `tail` means all;
  no hidden cap, retained-history index, per-event listeners, cache or virtualizer.
- **Proof at the history landing:** the `events` label does not activate or add a Tab stop. Open and
  close with the count, check its persistent panel ID, and confirm closed rows are unmounted. On host
  collapse, restore focus to the surviving count only when collapse removed focused history. Run the
  UI, history, and specimen ownership suites with the chevron on the count.
  Show the newest five of 1,000 including repeats. While reading the older of two identical calls,
  append, then evict it: keep the original selection on append; on eviction keep focus, select no
  replacement, and allow browsing to resume. Cover replacement, reset, and host-initiated collapse.
  Check native traversal, descendant controls, label independence and ellipsis at 280px. In
  DevHarness, use bare Escape to clear the current row without leaving the specimen. The separate
  shortcut cleanup comes after Passkey adoption. Prove the inherited user journey here; the key map
  and paint tests belong to KeyValue. Use `within` from the package test barrel, as the existing
  EventsView suites do after `2504f05f3`.

**WebKit proof:** without a chevron, the history occupied the full 280 CSS px with an 8px gap.
Changing the summary label left the history position and width unchanged. Scripted activation and
`Enter → ↓ → Escape` verified focus retention and cursor clear. Host collapse returned focus from
history to the count without moving focus already outside. The long link overflowed (264px of text
in 236px); both links were 14.84px high, kept their titles and hrefs, and blank space beyond the
short link missed it. The plain-text hover hint followed clipped → fits → clipped. One timed run
rendered 5 vs. 1,000 rows, with about 2/110ms until open and 1/52ms until the first arrow selection;
these are observations, not budgets.

With the chevron present, WebKit hit tests at the glyph center reached the count in LTR and RTL;
opening showed `5 of 1,000` above a 280px panel. With reduced motion emulated, Chromium reported
zero transition duration. Browser-dispatched Enter opened history; Tab moved from the count to
history, then to its links after Escape cleared the cursor. Focused versus blurred screenshots
showed painted pixels on all four settled outline edges for the short and long links.

### Count disclosure — part of the full-width history commit

Keep the count clickable. Add a decorative 14px chevron immediately after its caption, pointing
inline-end when closed and down when open. Number and glyph form one button, one accessible
control and one Tab stop; 14px is the glyph, not the hit area. Reuse the disclosure glyph
behavior, not a nested or adjacent `Buttons.Disclosure` button. Leave the default `events` label
plain and caller labels untouched. Both the closed and open count captions are non-selectable
while they act as the trigger; do not apply that rule to event values or the plain
zero-tail count. No general `Anchor.Button` redesign.

The existing disclosure owner still decides expansion. Verify a declined request leaves the
chevron and `aria-expanded` unchanged, `aria-controls` targets only the history panel, and a
host collapse recovers focus to the count only when needed. Check `1,000` / `5 of 1,000` in the
280px specimen, RTL and reduced motion. A plain zero-tail count has no chevron. This is the only
viewer-owned disclosure: no child twisties, row expansion, `ObjectView` or click on ellipsis.
Verify exactly one request from a caption click or from a hit over the glyph. Retain count-only
focus recovery, host refusal, zero-tail and embedded `.Value` cases in the same viewer suites.

## History continuation marker — separate follow-up

In expanded standalone count history, show a muted `…` below the oldest visible ordinal, aligned
to the same edge and using the same muted ink. Show it automatically
when `tail` leaves earlier supplied events out and at least one row is visible. The 1-based
ordinals refer only to the supplied snapshot: `1,000` through `996` means 995 earlier supplied
events are not shown. If the tail reaches `1`, omit the marker. Do not imply access to events the
host no longer supplies. Leave closed history, zero tail, list mode, and embedded `.Value`
unchanged. No new prop or mode.

The marker is not an event or a control: no occurrence key, click action, cursor target, or Tab
stop. Hide the visual glyph from assistive technology and expose equivalent static text, such as
“995 earlier events not shown,” without a live announcement. In the 280px specimen, verify five
visible and five browsable events plus one aligned marker. Arrow navigation stops at `996`, and
Tab skips the marker. Verify it is absent for full and zero tails, closed and empty history, list
mode, and embedded `.Value`.

**Proof:** WebKit aligned the glyph with both `996` and a one-digit ordinal in LTR and RTL;
removing the marker did not move the value column. Scripted arrows stopped at `996`. Chromium
browser-dispatched Tab and Shift+Tab skipped the marker, and the accessibility tree exposed the
static count instead of the glyph (speech not tested). In the append regression, removing the
occurrence ID prefix duplicated the real row keyed `"5"`; the corrected viewer preserves the
same selected node when the marker is removed and restored.

## ArrowRight on the focused count

`feat(ui-components): open EventsView history with ArrowRight on the count` landed as `aded3a236`,
which also added Left-to-close and refined the count–chevron spacing.

With keyboard focus on the standalone count button (number plus chevron), unmodified `ArrowRight`
requests opening when collapsed and `ArrowLeft` requests closing when expanded. Ignore the other
arrow in each state. Keep focus on the count; do not enter or select a history row. Enter, Space
and pointer activation still toggle through the same disclosure owner.

Verify one request per press, including when a controlled host declines and keydown repeats.
On refusal the panel and `aria-expanded` retain their existing state. Tab into an accepted opening
and confirm history still owns its own arrow navigation. Do not bind a global shortcut, change
shared Button or KeyValue keyboard behavior, or intercept keys in embedded `.Value` or list mode.

**Future extraction — revisit against a concrete reuse site.** The reusable unit in the
[standalone count](../../../code/sys.ui/ui-components/src/ui.react/ui/EventsView/ui.Value.Count.tsx)
is a text label with a trailing decorative chevron, not an event count or a history panel.
Compare the [controlled icon-only disclosure](../../../code/sys.ui/ui-components/src/ui.react/ui/Buttons.Disclosure/ui.tsx)
and its [shared glyph](../../../code/sys.ui/ui-components/src/ui.react/ui/Buttons.Disclosure/ui.Glyph.tsx):
reuse Button activation and focus paint, glyph direction and motion, and the existing
`onToggle({ next })` request convention. A labeled control would take the label, `expanded`, and
optional controls ID from its caller. Preserve one button, one focus ring, and no local expansion
mirror: Right requests open, Left requests close, and Enter, Space and click request a toggle.
The host may decline.
Keep count formatting, panel lifetime, and focus recovery in EventsView. Compare the proven
interaction with a concrete reuse site before choosing a shared API; extract in a separate
follow-up if it removes duplication. Do not change the icon-only contract in this keyboard step.

## Plain KeyValue text — shared overflow hint

[Cell](../../../code/sys.ui/ui-components/src/ui.react/ui/KeyValue/ui/ui.Cell.tsx) owns the hint
where it already owns the ellipsis: `truncateText && !link`, on both sides of table and spaced
rows. Use the existing cell; no public prop, wrapper, or shared hook. On non-touch pointer entry,
measure only that cell. Set its HTML `title` to the full displayed text only when
`scrollWidth > clientWidth`. Keep the full text in the DOM. Generated links and caller JSX keep
their own presentation: do not measure their parent, scrape descendants, use link destinations
as hint text, change caller titles, or add focus targets. Leave row-level truncation policy alone.

Clear only the cell-owned title on exit or when the displayed text or eligibility changes on
the same DOM node. Unrelated cursor renders must not clear it. A stationary resize does not
resample; the next pointer entry uses the new width. No render-time measurement, observers,
per-cell React state, or new keyboard or touch disclosure.

[History](../../../code/sys.ui/ui-components/src/ui.react/ui/EventsView/ui.History.tsx) passes its
projected value to KeyValue, retiring `HistoryLabel` and its duplicate ellipsis and mono styles.
In the [latest row](../../../code/sys.ui/ui-components/src/ui.react/ui/EventsView/ui.tsx), pass
both `latest.kind` and string or number renderer results directly as cell values. Call the renderer
once per projected value; retain `0`, empty strings, and intentional empty results without falling
back to `kind`. Preserve the existing latest wrapper's layout for caller JSX. Leave ordinals,
continuation, count, absent events, and embedded `.Value` unchanged.

**Proof:**

- **KeyValue:** move the width-sampling assertions from the [history hover test](../../../code/sys.ui/ui-components/src/ui.react/ui/EventsView/-test/-ui.history.test.tsx)
  to the cell owner. Cover keys and values in both layouts; assert clipped → equal width →
  clipped on re-entry. Touch, idle siblings, linked cells, and caller JSX must incur no width
  reads. With the pointer still over a titled cell, replace the text, set root `truncate={false}`,
  or resolve the same text to a link. Check the same cell and current row, retained root focus,
  no stale parent title, and an untouched caller title. No pointer exit or remount in these cases.
- **EventsView:** keep a thin projection regression for latest and history with both default kind
  and scalar renderers. In a browser fixture based on **Long identifier**, use the same label in
  latest and history. Narrow the summary value with a long key so only latest overflows; then
  shorten the key and constrain only the history panel so only history overflows. Verify the
  actual cell widths and opposite title results in both configurations. Check one-line height,
  compact mono size, and unchanged link title, hit area, and focus outline. DOM attributes and
  geometry prove eligibility; only a foreground hover observation proves native tooltip paint.

## ArrowLeft from the focused history root

In expanded standalone history, plain `ArrowLeft` requests close from the history collection or
while browsing one of its rows. No preliminary Escape. Leave focused controls, nested roots,
modified arrows, composing and already-handled keys and embedded `.Value` alone. Keep disclosure
in EventsView without inspecting private row markup or adding a tab stop. Test whether the same
handoff holds across nested roots before extracting shared behavior.

Browse owns the cursor; the panel requests close through the count’s disclosure owner without
consulting selection. A handled repeat makes no second request. Restore focus only after accepted
collapse strands it; sample focus in the panel’s own DOM scope and preserve focus already moved
elsewhere. On refusal the same root and current row remain. Do not promote a first-child DOM
assumption to a shared contract. `KeyValue.Cursor.set({}, rows, current).current` resolves cursor
validity; EventsView owns whether occurrence identity survives a replacement snapshot.

**Proof:** Open → Tab to root → Left returns focus to count. Reopen → Tab → select a row → Left
also closes in one press. With a refusing host, the same sequence including repeat makes one
request and preserves focus and selection. Check a focused descendant and modified keys. Verify
native Tab traversal and accepted focus return in a browser as well as the scoped tests.

## KeyValue row focus — focused versus remembered

EventsView inherits [Rows and controls](./keyvalue-row-copy.plan.md#rows-and-controls). Compare
two roots after the cues settle. Only the focused owner shows its adopted row as active; the other
root remembers its row. Check pointer re-entry, redraw and native reverse order.

**Occurrence identity belongs to EventsView.** Focus a history link, replace a keyless snapshot
with different events of the same length, then press Enter. Clearing the cursor is not enough:
the replacement link at that ordinal must not inherit focus or activation. Contrast moving a stable,
unique occurrence with evicting it. Recover to the surviving collection only if focus was stranded;
never override focus moved by the host. Keep snapshot policy out of KeyValue.

## Remove EventsView list mode

Count disclosure is the only interaction for opening history in both forms. The public `mode`
prop, `EventsView.Mode` type, alternate list layout, and specimen mode toggle are gone. Normal
specimen saves keep `debug` and `theme` and drop the old `mode` field. Expanded embedded `.Value`
still renders inline or bulleted content inside the host's cell; it does not adopt standalone
KeyValue history.

**Proof:** the specimen regression seeds a saved list preference, checks count disclosure under
both owners without a mode control, then changes the theme and verifies that the save drops
`mode`. UI coverage preserves the standalone keyboard and focus handoff and the embedded tail's
order and custom rendering.

## KeyValue row Copy

[keyvalue-row-copy.plan.md](./keyvalue-row-copy.plan.md) owns the standalone interaction and its proof.
The earlier Buttons.Copy landing above records the original default, not a requirement that
future consumers accept implicit feedback.

## Copy all — optional whole-set action

Opt the standalone viewer's **events summary row** into the KeyValue Copy action. Present it as
“Copy all events”, separate from the count disclosure, available open or closed when opted in.
No second viewer-level button and no Copy action per history occurrence. “All” means the supplied
snapshot at activation, oldest first, repeats intact. With 380 calls since reset, 50 supplied and
five visible, copy 50. Never copy the displayed count, substitute the tail, or imply access to
evicted events.

Before adoption, settle the EventsView host callback, shareable format and empty-set behavior;
verify that the accessible name distinguishes whole-set Copy from the count disclosure.
Require explicit host opt-in and host-owned safe projection, formatting and clipboard I/O.
Return the actual write promise and explicitly compose confirmed feedback for this action. No raw
payload fallback, label scraping or eager serialization while rendering or browsing. Use a recording
host callback (no clipboard write) to prove the 50-item case open and closed, a redacted sentinel
absent from the projected output, and that activating Copy
does not toggle history or change its cursor. Do not add clipboard behavior to embedded `.Value`.

## Linked labels: test Copy and Navigate as separate targets

Walk through a linked event label and `DocumentId.View` (copy the ID versus copy the URL).
For each, test what Copy produces, what Navigate opens, and what focus and selection do on
activation. Compare keyboard, pointer, and touch. These are specimens, not migrations. Start
with `Buttons.Copy`; record the composition that works or the case where it fails. Do not choose a public name
or add implementation, a row action, a reserved gutter, or a separate plan in this step.

Decide what a person can copy independently of what the label displays: the host supplies the
safe text or write operation at activation; never scrape JSX, copy an ellipsis, or infer an event
payload. The label keeps its original semantics. For a linked label, link and Copy must be
separate targets: Copy must not navigate, change the cursor or toggle history. Specify discoverability
on pointer hover, keyboard focus and touch without shifting text, clipping focus, or making every
history row a permanent Tab stop. If those constraints don't fit both examples, document the
limit and defer adoption. Whole-set Copy still uses its own snapshot contract.

## First consumer: Action callbacks

The [pure Passkey specimen](../../../code/sys.ui/ui/-sample/passkey/ui/-spec/-SPEC.Debug.tsx) already
appends one `{ kind: action }` per callback to `callbackHistory`, keeping the newest 32 in occurrence
order and counting all calls since reset. Redrawing does not capture; fixture selection and reset clear both
values. Integration reset must not clear the pure specimen. These are callback occurrences, not
authentication attempts or results.

At adoption, give each new occurrence an ephemeral ID with `slug()` from `@sys/std/random` **in
capture**, not render. Retry collisions against the current retained window, including the entry
about to be evicted. No durable uniqueness promise, registry, or account-event change.

Keep the `Action callbacks` heading. Pass `callbackHistory.items` to `EventsView.UI`; use the
existing `actionLabel` for `Last called`, `Callbacks: supplied` / `Callbacks: not supplied` for
the history label, and the host's total for `Calls since reset`. Retire [Intent](../../../code/sys.ui/ui/-sample/passkey/ui/-spec/-ui.Intent.tsx),
its private types and the legacy debug projection together. Keep one host-owned latest-call
announcement; opening history must not replay it.

Prove the three counts with a fixture, not a new retention policy: 380 calls since reset, 50
supplied, `tail={5}`. The host says `380`, the closed viewer `50`, the open viewer `5 of 50`.
**Account Last result is not this adoption.** It remains a single, atomic, result-specific status;
only the [Passkey plan](../@sys.ui/passkey-panel.plan.md#adopt-eventsview-for-last-result) owns
any later count-free adaptation. Do not accumulate history from renders.

## Existing viewer contract to preserve

- **Public surface:** `EventsView.UI` and unframed `EventsView.Value` from
  `@sys/ui-components/react/event`. No spelling aliases, runtime bus or DevHarness dependency.
  The [public types](../../../code/sys.ui/ui-components/src/ui.react/ui/EventsView/t.ts) accept
  mutable arrays or readonly snapshots of `E extends t.EventWithKind`. Oldest-first input,
  newest-first display, repeats preserved. Render `kind` literally unless the caller supplies
  `renderItem(event)`; do not inspect payloads or infer labels. `mono` affects values, not counts.
- **Count:** latest means the last *supplied* item. `tail` limits display, not capture or
  count. Use a muted `—` for absence, a plain total at zero tail, otherwise a toggle with
  localized counts. After the list-mode cleanup there is no count-free presentation. No paging,
  generic total, `defaultOpen` or occurrence-detail panels.
- **Disclosure:** omit `disclosure` for local state; supply `{ expanded, onToggle(next) }` for
  host ownership. The host may decline. No mirrored value, render writes or public controller.
  The full-width refactor retires the default label toggle in standalone mode. The count retains
  `aria-expanded` and `aria-controls`, and caller labels stay untouched. Nonempty replacement and
  a zero tail preserve local state; refill from empty or return from host ownership starts local
  state closed. Preserve the same focused caller-label node across these transitions.
  The specimen's owner switch exercises both paths without copying state.
- **Embedded placement:** `.Value` contributes its count and expanded history inside the host's
  `v`, never a second frame or siblings of the host cell. Use the [existing host-cell fixture](../../../code/sys.ui/ui-components/src/ui.react/ui/EventsView/-test/-ui.test.tsx),
  not a production Account row, to check one frame, host-owned label, empty/single/multiple values
  and narrow wrapping. The host owns retention, reset and announcements.

## Landed supporting decisions

- **KeyValue identity:** static and reorder rendering resolve each item directly in its sibling
  scope. Missing, blank or sibling-duplicate IDs are not targets; a drag ID is not a cursor ID.
  `[]` denotes the root; `undefined` below an unaddressable group must not make a nested copy of
  the same object acquire the root target. This removes quadratic cursor resolution for flat
  rows, not all tree work. Ordered navigation still uses public `Cursor.scope`; no lookup cache.
- **Absence:** `KeyValue.EmptyValue` is a prop-free presentation, not an emptiness predicate.
  Consumers decide what is absent; leave literal dashes, zero, blank lists and named states
  unchanged. The KeyValue leaf owns glyph/opacity proof in both themes, not each consumer.
- **Links and actions:** `Anchor.Button` uses a native action button. `A` is `Anchor.UI`;
  `Anchor.Link` and `Dev.Link` navigate, even when an observer can cancel navigation. No empty
  destination masquerades as an action. Keep caller names, disclosure attributes and focus styles.
- **Specimen imports:** production leaves do not import test barrels. Local specimen `common.ts`
  gets `Dev` from its package UI test barrel, not through the production component. The [generated
  package barrel](../../../code/-tmpl/-templates/tmpl.pkg/src/ui/-test.ui.ts) supplies both UI
  scaffolds; the [generator test](../../../code/-tmpl/src/-tests/-m.mod.ui.dev.test.ts) checks the
  mapping and generated specimens. The five existing consumer packages followed that boundary;
  ProseMirror/Stripe splash and demo entrypoints and runtime adapters are not specimen imports.
- **Types and scaffolds:** use canonical `CssEdges`, `Style` and `WebFont` types, keeping the
  `EventWithKind` bridge type-only. `51ae00c2d` already aligned both UI templates with `Style.Input`.
  Keep real runtime defaults on `D`; no `DEFAULTS` alias, downstream mirror or `@sys/ui-css` change.

## Follow-on cleanup: DevHarness navigation shortcuts

After Passkey adoption, use Command+Enter on macOS and Ctrl+Enter in DevHarness on
Linux (including Omarchy) and Windows to open the index from the app root. Add Shift to go up
one level: specimen → index → app root, one level per press. Reserve unshifted Enter with the
platform command modifier for future drill-in from the index; do not implement drill-in here.
Show the platform's actual chord wherever shortcuts are displayed. Follow `Keyboard.Is.command`'s
platform convention locally; do not redefine the shared `CMD` matcher or change Monaco callers.

Consume only when navigation happens; leave up at the app root and open-index inside a specimen
alone. Preserve shortcuts owned by focused editors and forms, and leave bare Escape to the focused
control. Retire the Cmd+Escape binding from `9412a4606` without an alias or keyup fallback. A visible
`← Specimens` link is out of scope for this cleanup.

**Evidence:** in the same focused Scotty pane without reloading, bare Escape delivered keydown and
keyup; holding Command and tapping Escape delivered only Command down/up. A scripted Cmd+Escape
keydown navigated to the index. The plain-browser failure was reported but not instrumented;
the evidence does not identify what intercepted the chord. Verify both directions with physical
keypresses in macOS Scotty and a plain browser, and on Omarchy. Verify Windows separately before
claiming support there. Check no-op routes and focused editor/form pass-through; scripted events
alone are not proof of physical key delivery.

## Divide adjacent history rows

`25ac111ed feat(keyvalue): add row-owned dividers` resolved spacing and paint in standalone
KeyValue. EventsView is a consumer of that public row API, not a second divider implementation.

In [the history row projection](../../../code/sys.ui/ui-components/src/ui.react/ui/EventsView/ui.History.tsx),
use a bottom divider on each visible numbered event row that has another numbered event row
below it. Derive this from the projected events before appending the continuation marker: five
visible events give four rules, with or without `…`; a single visible event gives none. Use a light
dashed rule with the same 13px left inset as the ordinal column. Leave the summary, continuation
marker behavior, occurrence IDs, and disclosure behavior unchanged. No `hr`, custom divider CSS,
EventsView public prop, or upstream API change.

Add focused EventsView coverage for which rows receive rules and for a single visible row. In the
actual history specimen, check at normal scale in light and dark that the rules help track the
ordinal to its event, the long label still truncates, and the last numbered row has no trailing
rule. Arrow through the rows: selection should meet the rule without moving the columns or changing
the row geometry, and Left should still close history and restore focus to the count. The only
intended spacing cost is the existing KeyValue contract: one CSS pixel per marked seam.

## Composed KeyValue roots: entry and one-level return

**Entry case — EventsView.** After Passkey adoption, compare native Tab/Shift+Tab traversal
with and without a prototype `tabIndex={0}` on the outer summary. With history open and
closed, trace the summary, count, caller links and history root; identify the action available
at each stop. Keep the existing order if the extra stop offers none. Do not select a summary
row just to signal focus, change count disclosure or presume a public `tabStop` prop.

**Down from the expanded count — prototype, not part of the Left commit.** With the count
focused and no history row current, compare native Tab into the child followed by Down or Enter
with one plain Down from the count. The destination should be the same: browsing the child's
first navigable row, no row control activated and no second advance.
Right reveals without entering; Down enters already-open history. Target that child directly,
not the next Tab stop: putting Copy beside the count must not change where Down goes. Keep
native Tab/Shift+Tab intact. With history closed or no navigable row, leave Down unhandled and
focus on the count. Down from a focused link or Copy button is not the count's gesture.

In a browser, compare collection focus, row browsing and remembered context after motion settles.
Can you tell which root would receive the next key? Verify focus and current row separately from
paint. Shift+Tab back through the native stops to the count with history still open. For the count's
proposed Down gesture, compare resuming a remembered row with restarting at the first. If adopted,
land it as a separate behavior change, not an extraction.

**Recursive case — KeyValue without events.** In a standalone specimen, compare a group inside
one cursor model with a row disclosing a separate KeyValue. Opening content, moving DOM focus into it, and selecting its first row are three
different actions. Test the proposed drill-in: the child becomes the active root for browsing;
its parent retains the entry point. Do not assume that stepping back must also collapse the
parent, or that replacing the whole visible table and expanding one inline are equivalent.

Walk A → disclose B → step into B → drill into C → back to B → back to A. At each step record
which root owns keys, actual focus, each root’s current row, and which panels are open. One
press must not act on two roots. Compare native Tab/Shift+Tab, focus on a child control, a
refused transition, and a parent row removed while away. Include two roots sharing a controlled
cursor: a target missing locally must not erase another root’s selection. Use the landed
EventsView behavior as a regression case, not as the definition of all KeyValue navigation.

**Extraction gate:** record the coherent behavior first. Separate any newly desired interaction
from a behavior-preserving refactor; give it its own design and proof. For an extraction, run
the same traces before and after and name the code each consumer stops owning. First candidate:
exact element focus in its own DOM scope (`@sys/ui-dom`), with BulletList and KeyValue cases in
a document, a shadow root, and a second document. Share the focus question, not the meaning of
Left. Keep occurrence/snapshot policy local; defer a shared trigger/panel until another consumer
needs the same accepted-collapse focus recovery. No generic history viewer or keyboard controller.
The outcome is a tested navigation contract and a decision: keep the behavior local, extract a
proven common operation, or propose a behavior change. Open a dedicated plan only once there is
specific work to carry forward. Extraction is a decision, not another promised task.
