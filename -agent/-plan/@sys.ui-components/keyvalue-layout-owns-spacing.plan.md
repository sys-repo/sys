@sys.ui-components
keyvalue-layout-owns-spacing.plan.md
- [x] fefefe842 refactor(keyvalue)!: make layout the sole owner of grid spacing

## Decision

Remove the public root `style` input from `KeyValue.UI`. A caller sets internal grid spacing with
`layout.rowGap` and `layout.columnGap` (CSS pixels). A caller styles the placement or width of the
component on its own host. KeyValue must not inspect, filter, parse, or forward caller CSS onto its
layout grid. Do not replace `style` with `className`, a CSS-key blacklist, or a type-only exclusion
that still forwards the object at runtime. This decision concerns the KeyValue root, not every
`style` prop in the toolkit.

Document the ownership rule at `KeyValue.Props`, where a caller sees it: the root is the whole
`KeyValue.UI` instance. Width and margins place that instance in its host; `layout.rowGap` and
`layout.columnGap` space its contents. A root `style` prop, where offered, is not an API for styling
private rows, cells, dividers, or their focus states. Do not target descendants or suppress their
focus indicators from the host. KeyValue owns keyboard focus and its visible feedback; callers may
style the focus of controls they themselves render. If a caller needs new behavior inside KeyValue,
name the use case and decide its public contract instead of reaching through the root with CSS.

This is a breaking change, not a cleanup with identical behavior. For example,
`style={{ gap: '9px 17px' }}` on a table becomes `layout={{ kind: 'table', rowGap: 9, columnGap: 17 }}`.
The typed layout also applies inside nested groups; the old CSS override was root-only. Percentage,
computed, and state-dependent internal gaps have no promised equivalent. Do not silently approximate
them or invent a second API to migrate a hypothetical caller. Note the migration in the public docs
and commit body. The earlier divider feature (`25ac111ed`) stands; its archived plan is not reopened.

## Implementation

1. Trace uses of the public component and its props across the workspace, including import aliases,
   object spreads, specimens, and `KeyValue.Switches` (which derives and forwards KeyValue props).
   Known non-gap uses are the Passkey account title's bottom margin, the Anchor focus specimen's
   220px constraint, the timecode driver dev info panel's composed caller style, and the media
   playback NavFooter specimen's `Margin: [0, 20, 15, 20]`. Migrate each at
   the caller, preferably on an existing host. Preserve the visible margin, link truncation, and
   host sizing rather than merely making the types compile. Audit forwarded styles for focus or
   other behavior that cannot be moved to a host unchanged; surface any such use explicitly.
2. Remove `style` from `KeyValue.Props` and stop reading it in `ui.tsx`. Remove `toRootGap` and its
   shorthand, alias, pseudo-class, and native-gap branches from `u/u.rootStyle.ts`. Use the resolved
   layout for both grid spacing and divider slots. Remove the unknown CSS-gap state from the sibling
   resolver once it has no producer. Do not move this work into a CSS utility, computed-style read,
   or DOM observer. Do not introduce an extra wrapper inside KeyValue. Keep focus paint and keyboard
   handlers on the current root, including the reorder root; leave shared FocusStyle policy alone.
3. Keep what the old divider work established: unmarked pitch, `hr` as a separate cursor boundary,
   one extra pixel per ruled seam, declarer-owned ink and insets, and the same physical seam for
   `upper.bottom` and `lower.top`. Do not touch the separate EventsView history adoption.

## Acceptance

- Add a public type regression: KeyValue and Switches accept typed layout gaps and reject a direct
  root `style` prop. Also exercise an extra `style` arriving by JS or spread: it must not affect the
  root grid. Removing a property from the TypeScript declaration alone is not sufficient.
- Replace the obsolete CSS-override cases with typed-layout coverage, not a deletion of the spacing
  regressions. Check default, zero, and odd row gaps, an independent 17px column gap, nested and
  section-only groups, and a row next to an `hr`. With a 9px row budget and one shared stroke, expect
  4.5px ordinary clearance on either side and 1px of ink, not another 9px of grid gap.
- Run the owning package checks and affected consumer checks, including the KeyValue, Switches, and
  EventsView tests. In matched WebKit fixtures, compare columns, seam position on owner swap, and
  selection contact in table and spaced layouts; retain coverage of static, projection, and reorder.
  Check the migrated consumer examples at their original width. Report measurements separately from
  visual observations. No new divider implementation, public spacing knob, or CSS parser remains.

## Closeout evidence

- The affected suites passed (61 tests), as did the three affected package type checks. The review
  reran the divider and public-type suites: 26 steps passed. The spread-input regression failed
  before the implementation and passed after it for both KeyValue and Switches.
- The owner accepted the rendered examples by eye. The screenshots show selection meeting a divider,
  aligned columns, and truncated labels. This was visual sign-off, not a matched WebKit measurement
  or a width-by-width verification of all four migrated callers.
- The public props document the pixel-gap migration and host placement. The implementation commit
  has no migration body. Review also noted that the public example does not explain the change from
  root-only CSS spacing to layout spacing inside groups; the distinction and unsupported CSS cases
  are recorded under Decision above.
