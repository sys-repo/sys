@sys.ui-components
keyvalue-row-dividers.plan.md
- [x] 25ac111ed feat(keyvalue): add row-owned dividers

## Intent

Keep a dense list readable as the eye moves down either column. Comparable rows should have the same ordinary clearance above and below their content, including the last line of a multiline value. A divider marks an edge; it must not decide whether the row has breathing room. Selection reveals the row box without changing it. `hr` remains a separate item and cursor block boundary.

Resolve row spacing in this feature before landing it, not in a later cosmetic pass. Finder’s Information panel is the design reference: comparable rows have a steady pitch, keys and values share a baseline, and section headings are distinct. Match that hierarchy, not screenshot pixels. Protect the original compact row pitch. The existing data-row shell owns the block inset, whether marked, unmarked or selected. Pay for it from the existing gutter, not by increasing the density budget.

## Row contract

Add `readonly divider?: Divider` to `KeyValue.Item.Row`. Keep the types with the other `Item` contracts:

```ts
type DividerEdge = 'top' | 'bottom';
type Divider = DividerEdge | {
  readonly edge: DividerEdge;
  readonly opacity?: t.Percent;
  readonly dash?: readonly [ink: t.Pixels, gap: t.Pixels];
};
```

Omitted: no mark. `'bottom'`: one solid CSS pixel of theme foreground at a single muted default opacity. `opacity` affects only the ink. `dash: [3, 2]` repeats 3px of ink and 2px clear; use a solid rule for an invalid dash tuple (lengths must be finite and positive). Follow the row's existing `x` insets, clipped to its box. Author each shared edge once; no sibling border collapse, thickness, color, SVG, or new item kind.

## Spacing and selection

Spend a fixed gutter once. Each data row takes half the gutter inside each block edge. At the default 4px budget, a row/row pair spends 2px + 2px inside the shells, a row/non-row pair spends 2px inside and 2px outside, and two non-rows keep all 4px outside. The last row before an `hr` has the same interior as a row in the middle of a run. Preserve authored `y` and section margins, including asymmetric values. Each group resolves its own siblings; no divider crosses a group or a non-row item. Only an exposed row edge at the start or end of a scope adds half a gutter, because there is no sibling gutter there to reuse.

A marked edge reserves one additional CSS pixel for the stroke, outside the ordinary content clearance. A shared rule costs one pixel, not one per neighbor. At the default gap a plain seam is 4px; a ruled seam is 2px clear, 1px ink, 2px clear before authored `y`. Swapping the declaration, changing opacity or moving selection must not move the seam, text or columns. No per-glyph or multiline offsets.

The selection band should reach the ink, continue through clear dash intervals, and extend past the line's inset ends. Swapping the declaring row should not visibly change the seam. Judge this at normal scale, not by byte-identical pixels. No selected-divider prop.

**Gap resolution.** The same allocation applies to the default `layout.rowGap`, an explicit layout value, and a fixed root override. Zero stays zero; an odd budget splits fractionally. A native CSS override stays on the grid without allocating row padding from it.

**Caller-owned root gap.** The unmarked layout at the same settings is the reference: spend its effective row gap exactly once. A caller's `style.rowGap` may be zero while `layout.rowGap` is positive, or positive while the layout gap is zero. Do not decide whether to split, or how much to split, from the layout number alone. Preserve the column component of `style.gap`; a root override does not change the gap inside a nested group. Respect composed `Style.Input`, not just plain objects. Use `layout.rowGap` without a root gap override for predictable shared seams. Plain pixel overrides such as `gap: '9px 17px'` also share the gutter. Keep relative, computed, mixed-unit or state-dependent gap declarations on the grid: the rule stays on its declaring row, so selection on the opposite row need not reach it. Reusing percentage gap as padding would resolve against a different axis. Do not parse arbitrary CSS into pixels, silently discard an override, or add a public prop.

## Rendering boundary

Account for row interior, sibling gutter, and ink separately. Name the rendered element and CSS property responsible for each in table and spaced layouts. Prefer native layout on existing elements; keep sibling allocation only where it provides behavior CSS cannot supply as simply. The shell that paints the edge reserves the stroke thickness on that edge only; unmarked rows keep their pitch. Preserve the declaring row’s insets and dash phase. Use the actual layout gap, not a fixed 4px offset. No nested table, negative-margin compensation, specimen-specific padding or new public spacing control.

Once the two selection bounds meet, paint the shared 1px stroke on the upper shell's bottom edge, using the declaring row's ink and insets. An outer edge stays on its own shell. Compose this background above the existing arrival gradient. For dashes, repeat the ink pattern from the left inset with `repeating-linear-gradient`. `Cell` paints its active lane above the shell; focus/blur also updates both fills directly. If this local stroke passes the visual test, keep it. Consider more complex ink compositing only for a demonstrated failure; do not assume an opaque host or cut a full-width stripe out of selection.

Use the shared shell paint path for static, projection and reorder items. Do not add a child to the WebKit subgrid or split the line across cells: the table row body is `display: contents`. Preserve column tracks, row identity and navigation. Use the same spacing path with or without dividers. The stroke adds no child or separate hit target. Recompute shared edges in rendered sibling order after reorder, without moving the declaration to another item.

## DevHarness sample and proof

**Live specimen.** In Samples → Row dividers, `Swap edge owner` moves the dashed declaration between `truncate.bottom` and `columns.gap.top` without changing the cursor or row IDs. Both rows use `x: 20`; `truncate` keeps its asymmetric `y: [1, 2]`. The multiline `description` and following plain `status` make lost clearance easy to spot.

**Gap regression, red first.** In WebKit render `A, B, hr, C` with `layout.rowGap: 4` and `style.rowGap: 9`. Record the unmarked positions, then toggle only `A.divider` to `'bottom'`. The marked shells must meet; A text and the table value-column start must stay put. Relative to the list origin, B and following items should advance by exactly the reserved stroke pixel, not by an extra gutter. Run in table and spaced layouts. Check the two zero/positive override directions and a two-axis shorthand such as `gap: '9px 17px'` against their own unmarked baselines. Pin the allocation/root-composition regression in the scoped suite; DOM mocks and CSS strings alone do not prove layout.

Column-only overrides (`columnGap` or `gridColumnGap`) do not change the row budget. With identical two-row tables and a 17px column override, WebKit measured 4px of stroke movement on owner swap with the alias before correction, and zero afterward for both spellings. A percentage row gap and a competing `gap`/`gridColumnGap` pair still use native spacing. A group shell needs only to know whether its own fixed gutter is split; resolving ink and child slots belongs to the sibling renderer.

**Compact-layout proof.** The lone-row regression first failed because the grid kept its full gap on both sides of the padded row. Tests pin all three boundary kinds, marked and unmarked spacing, fixed zero/odd overrides, shorthand columns, and nested scope isolation. In live WebKit without CSS overrides, Comprehensive measured 551.33px (+2px versus the original), with 18.84px ordinary pitch and the original 34.84px from `device` to `Audio Input`. With seven reserved strokes, Row dividers measured 294.13px (exactly 7px above the compact inset-only rendering). These panel heights describe the measured fixtures, not later specimen edits: Comprehensive was measured before the audio insets and row rules, and Row dividers before the two plain rows above `description`.

At `description` → `status`, WebKit measured 2px from the upper value cell to the stroke, 1px ink, and 2px to the lower value cell, with touching shells in table and spaced layouts. Swapping the dashed declaration in both layouts left all measured shell and cell rectangles unchanged. These are cell-box distances, not glyph-ink measurements.

**Landing verification.** The final render refactor and test cleanup passed the package type-check and the KeyValue, KeyValue.Switches, and EventsView suites (33 tests and 279 steps with leak tracing). The browser geometry measurements above predate that render refactor. Numbered history-row dividers in EventsView are a separate use of the public API, outside this KeyValue change.

**Whole-panel density control.** In Samples → Comprehensive, capture the full panel before and after any candidate at the same width, font, zoom and layout. Use `Video Stream` → `id / resolution / fps / device` to measure ordinary row pitch (successive equivalent text-box positions) and report total panel height. Inspect the transition to `Audio Input`, the authored `channels.y`, and the chip and Save button: section space is intentional and taller content must fit without squeezing it into a fixed row height. Do not buy a better divider specimen by silently loosening every unmarked row. If density changes deliberately, show the cost and benefit in both specimens before choosing it.

**Divider clearance.** At normal scale compare `boolean` above a rule, selected `columns.gap` before the `hr`, and the last line of `description` above `status`. Use otherwise identical single-line rows with `y` omitted as a control; `truncate` has authored `y` and is not that control. Measure cell-to-stroke and cell-to-band clearances separately. Report list height, not just unchanged text when toggling ink. Reject a density that only works for interior rows. A pixel-centered stroke or passing geometry test is not visual acceptance.

**Selection check.** With the cursor enabled, Option-click `truncate`, then click `Swap edge owner`. Compare settled frames first, then frames at the same flash phase. Hold the lane, focus and backdrop fixed: the line should not change weight, hue or position. With the owner fixed, move from `boolean` through `columns.gap` and back; blur and refocus with a lane active. Look for one rule and a continuous band on either selected side, in light and dark themes and both layouts.

**Separate paint probe.** The swap button does not change spacing or opacity. To inspect cell contact, set `layout.rowGap: 0` and give both rows `y: 0` and `x: [7, 11]`. Use `dash: [3, 2]` on a nonuniform backdrop. With a lane active, inspect the stroke across the column gap, a clear dash interval and a point past the inset. The ordinary fill should reach the edge in all three places; at `opacity: 0` there should be neither ink nor cutout. Compare at normal scale. Cover nested, projected and reordered items; CSS strings and bounding boxes alone cannot establish paint continuity.
