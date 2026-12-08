@sys.ui-components
bullet-halo.plan.md
- [x] d92b3bb33 feat(ui-components): add selected color samples to the Bullet specimen
- [x] [spinners-ring.plan.md](./spinners-ring.plan.md)
- [x] a206b666b refactor(ui-components)!: clean up the Bullet API
- [x] 9760a47c4 refactor(ui-components)!: migrate Bullet callers and remove legacy sizing and paint props
- [x] d4016c961  feat(ui-components): add Dev.DebugPanel.Caption for grouped controls
- [x] c1d0c6478 feat(ui-components): add ring and spin halos to Bullet and its specimen
- [x] 6bd943e17 feat(ui-components): add overlay layout for Bullet halos
- [x] a25c04824 feat(ui-components): support per-item marker halos in BulletList
- [x] 7d2c79829 feat(ui-components): add Dev.DebugPanel.Title for specimen section headings

The planned `feat(ui-components): add an optional ring or spinning halo to Bullet` and `feat(ui-components): expose the halo control in the Bullet specimen` landed together in `c1d0c6478`: the renderer added decorative ring/spin paint and the specimen added the control, samples, and persisted state. `d4016c961` landed Caption before its specimen use. The subsequent refinement `c4475bba1` added explicit track paint and compact sizing.

The planned `refactor(ui-components): clean up the Bullet API` landed as `a206b666b refactor(ui-components)!: clean up the Bullet API`: it introduced `dot` and `<Bullet.UI />`, updated callers to the new export, and retained the input bridge for the next item.

## Baseline: selected-color specimen before the API migration

The following describes the landed specimen and its old props, not the target API.

Use the existing public props. `filledColor` is the resting paint when `filled` is true; `selectedColor` takes precedence only while `selected` is true. White is the resting paint of these examples, **not** a new default for `<Bullet />`. An unset `selectedColor` still uses the renderer's blue. No status enum, palette prop, or new renderer code.

```tsx
<Bullet filled filledColor={Color.WHITE} selected={selected} selectedColor={Color.GREEN} />
```

Use `Color.GREEN`, `Color.YELLOW`, and `Color.RED` through the specimen's existing `Color` import. These are the system [color constants](../../../code/sys/color/src/m.Rgb/m.Color/u.COLORS.ts); do not sample hex values from the screenshots or give them domain names such as success, warning, or failure.

**One Samples list.** Keep Outline, Filled, Selected, and Solid white; add **Selected · Green**, **Selected · Yellow**, and **Selected · Red**. A row is a complete center-paint recipe, not a second selector with its own state. A color-only chooser would either do nothing visible on an unselected dot or silently turn selection on. Naming the rows *Selected* makes that action explicit.

- Picking a colored row applies `filled: true`, `filledColor: Color.WHITE`, `selected: true`, and its `selectedColor` in one batch. Toggle the existing `selected` control off → white; back on → the chosen color. No repeat trip to the list. Theme, size, border and (later) halo are independent.
- Picking any of the four original rows clears `selectedColor` and applies its existing recipe. In particular, **Selected** after **Selected · Red** must show default blue; **Solid white** must not carry a hidden red override. Preserve fresh/Reset behavior and saved Light preferences. `selectedColor` joins the existing persisted props; absent in older snapshots and after Reset means unset.
- Derive the highlighted row from effective center paint, as today: a colored selection identifies its row, and toggling it off onto its white fill highlights Solid white. Do not persist a row ID. Drive the three new rows from one local label/color table, not three click handlers or a public palette registry.
- Proof: in the specimen activate a color from Outline, toggle selection off/on, then pick plain Selected. Check that the center—not just the list highlight—goes colored → white → colored → blue, with theme and size unchanged. Spot-check the other two tokens. Extend the existing Reset fixture for the new persisted prop; do not add a seven-row DOM matrix or test the constants library. This step changes only specimen code and its existing test. The green ring in the reference is not part of this step.

## After the Ring prerequisite: express Bullet paint directly and migrate its callers

A status title already knows its color; it should not have to claim it is selected to paint a solid dot. A list still owns selection, keyboard behavior, and accessibility. Bullet should describe what to draw, not why. Replace `selected`, `filled`, `selectedColor`, and `filledColor` with one way to express center paint. Treat removal of the public props as a breaking change; document the old-to-new caller mapping.

**Module and dot contract.** Follow the UI module template: export a frozen `Bullet` object with a `UI` component (`<Bullet.UI />`). The public type namespace contains `Bullet.Lib`, `Bullet.Props`, and `Bullet.Dot.Props`. The enduring `Bullet.Props` surface is `dot?: Bullet.Dot.Props`, `theme`, and `style`. `Bullet.Dot.Props` describes the mark:

| Field | Meaning |
| --- | --- |
| `diameter?: t.Pixels` | Natural center diameter, default 8px. Caller style sizes the root last; the painted body stretches to it without its own minimum or fixed diameter. |
| `fill?: t.Color.AlphaInput` | Omitted: `theme.bg`, not a hole through to the host. Apply explicit paint unchanged over the theme background underlay, including translucent fill. |
| `borderOpacity?: t.Percent` | Opacity of the 1px `theme.fg` border only. Defaults: Light 0.16, Dark 0.22. Zero clears the edge without changing fill. Light foreground is ink (`#293042`), not black; keep foreground opacity rather than a signed gray tint. |
| `colorTransition?: t.Msecs` | Transition the background color only. Omission or zero means no transition. |

**1. Introduce dot paint and adopt the UI module shape.** Update Bullet, its specimen, and focused tests. Mechanically update callers to `<Bullet.UI />` and the new type names across the entire workspace, including deploy packages. This is a breaking export change; do not add a callable shim or migrate caller paint in this step. Resolve the theme once. For this one buildable commit, normalize inputs at the boundary **per field**: a defined dot field wins (including zero); otherwise resolve the corresponding legacy input and then its ordinary default. Legacy fill precedence is selected color or blue, else filled color or 16% foreground, else theme background; an inactive color prop alone does not paint. Feed one set of resolved values to one renderer. Do not add a root `diameter`, a `dot.size`, or a halo prop.

- **Compatibility:** compare old-only and new-only outline, translucent and solid paints. With legacy red selected and a 180ms transition, `dot={{ fill: Color.GREEN, colorTransition: 0 }}` gives green without a transition; `dot={{ diameter: 16 }}` changes only diameter. Assert actual border paint on Light and Dark for omission, zero, and BulletList's 0.28, not just the alpha channel. Type-check affected caller packages, including `@tdb/slc`.
- **Footprint:** in a browser at 20px host font, measure BulletList's `md` marker root **and its bordered body**: both must be 10 × 10 CSS px. Also check that `size={22}` with `dot={{ diameter: 16 }}` yields 16px without a style override. Mock CSS declarations do not establish painted bounds.
- **Specimen:** keep recipes and storage types harness-owned. Explicitly project theme, diameter, and visible fill into the subject instead of spreading recipe signals into Bullet. An unselected white dot can remember red for reselection without passing that memory to the renderer. Preserve saved Light/22, fresh Dark outline, and Reset to Dark, natural diameter, plain Selected blue. Check the painted red → white → red → default blue sequence and Reset/reopen; keep the focused regression, not a preset matrix.

**2. Migrate callers, then remove the bridge in the same commit.** Cover BulletList, Media.Devices, the playback grid and KeyValue sample, the files UI and passkey sample, the Monaco and Automerge drivers, and the [SLC playlist item](../../../deploy/@tdb.slc/src/ui.content/ui/ui.Playlist/ui.Item.tsx). Keep selection in hosts that own it. Verify BulletList's command marker versus selected choice, the playback grid's translucent versus solid blue, and service callers that supply their own color. Migrate `<Bullet.UI size={n} />` to `<Bullet.UI dot={{ diameter: n }} />`. Move root `borderOpacity` and `colorTransition` into `dot`. Keep BulletList's own `bullet.borderOpacity` surface as `Pick<t.Bullet.Dot.Props, 'borderOpacity'>`. Delete all seven legacy Bullet root inputs (`size`, `selected`, `filled`, `selectedColor`, `filledColor`, `borderOpacity`, `colorTransition`) and their normalization in this commit. No deprecated aliases, renderer fallback reads, compatibility types, or bridge-only tests remain. Verify against JSX, prop spreads, type references, specimen controls, and examples; leave unrelated callers' own `size` concepts alone. Document the breaking mapping and type-check and test the affected packages. Saved specimen preferences belong to the harness, not the renderer API.

**Out of scope:** palette tuning, halo implementation, and halo sizing. The stashed prototype (`e02fd712e`) is a visual reference, not a reason to restore the old API. Revisit scaling in the halo step using the 8px result as the reference and comparing larger sizes.

## Later: halo on the migrated paint API

The original motion reference shows the same white dot inside two rings. One ring is quiet; the other carries a bright arc. Keep those as two independent visual choices: **the dot says what the marker is; the ring can show activity without replacing the marker.** A green service marker can stay green while a refresh runs. The caller decides what that activity means.

Design `dot` and optional `halo` as sibling configurations. The dot owns fill and the opacity of its 1px theme-foreground border. A halo composes the Ring leaf around that dot; it owns clearance and placement, not a second drawing or animation. Settle the exact integration props against Ring's landed contract. Omitted means no halo; activity is indeterminate, not a percentage.

## Paint and layout contract (default: reserve)

| `halo` | Center | Surround | Layout |
| --- | --- | --- | --- |
| omitted | Existing Bullet paint | None | Existing footprint, including caller style overrides |
| `'ring'` | Same dot, same diameter | Quiet, complete track separated from the dot by a clear gap | Reserve the entire ring |
| `'spin'` | Same as ring | Same track plus a round-ended activity arc | Exactly the ring footprint; only the arc rotates |

- `dot.diameter` describes the **center**. The halo must not steal pixels from it. Pass Ring the outer `diameter = dot.diameter + 2 × (gap + thickness)` using resolved pixel values and explicit radial `thickness`; use the same geometry for both modes. Keep the 8px dot / 4px gap / 3px stroke anchor (22px outside). At the supplied reference image scale use 10 / 5 / 4 (28px outside); at 64px use 64 / 7 / 5 (88px outside). The Light/Dark comparison included 8, 10, 16, 22 and 64px. The default gap and stroke grow together, then stop; an explicit gap changes only clearance. Ring still owns the drawing.
- Let the actual host background show through the gap. The existing center has its own theme background beneath the fill; preserve that underlay for translucent fills without painting the whole halo box. Keep the track neutral using the resolved theme foreground. Derive the arc from the migrated paint contract, not selection state. Check both a colored dot with a matching arc and a white dot with a contrasting arc. Turning off the dot’s edge must not erase the halo.
- Keep caller `style` on the outer root. With no halo, add neither a minimum nor a fixed-size inner dot: the painted body stretches to the styled root, as [BulletList](../../../code/sys.ui/ui-components/src/ui.react/ui/BulletList/ui.tsx) requires for its `0.5em` marker.
- With a halo, the derived outer diameter is the minimum on **both axes**. Caller styles otherwise apply last: a smaller requested box cannot lower this floor; a larger box centers the natural-size drawing without scaling it. Do not clip the ring or paint it outside the slot to satisfy an undersized request. Adding a halo may take space; switching ring ↔ spin must not move the center or its neighbor.
- Draw the track and short arc in the first render. In reduced motion, or before animation CSS is installed, `spin` shows a **stationary arc**, distinct from a plain ring. In normal motion rotate only the arc around the center of the mark, not the center of the arc’s bounding box. The ornament is noninteractive, hidden from assistive technology, and cannot take focus or pointer events. It adds no `status`, `progressbar`, `aria-busy`, or focus-ring semantics. The host owns the accessible status text when activity matters.

## Implementation boundary

Work inside [the existing Bullet component](../../../code/sys.ui/ui-components/src/ui.react/ui/Bullet/). This is an extension, not a new template module.

- **`t.ts` / `ui.tsx`:** document center size, gap, and the halo-only minimum. Bullet sizes the slot, centers the ring and dot, and supplies resolved paint. Consume the Ring leaf without importing the spinner family barrel. No private SVG renderer, keyframes, or motion policy in Bullet. Keep the `Bullet.UI` export and a single path for center paint.
- **`-spec/-SPEC.Debug.tsx`:** one prop control cycling `undefined → ring → spin`, using the existing `Signal.cycle` pattern. Persist the knob in the existing attachment-owned snapshot; absent in older snapshots and after Reset means off. Use `halo: (undefined) ← default: off` when unset. Keep **Solid white** a center recipe: selecting it must not set or clear halo; changing halo must not change sample, theme or size. Offer two reference-size sample commands, Green and White: each sets a 10px dot and a quiet 28px ring without changing theme. These are size-and-paint examples, not new center states or a persisted row ID. All ordinary center recipes remain independent of the halo setting.
- The halo renderer step does not change BulletList, passkey consumers, shared spinner, harness, template, or exports. A halo becoming a first-class UI concept here does not make it a new system primitive.

## Debug panel helpers

- **Caption:** land the panel-specific adapter before its first caller in the Bullet specimen. Compose `Dev.Caption` with 12px above and 4px below; keep the primitive spacing-free and caller style last. No panel container or provider.
- **Title:** `7d2c79829` adopted `Dev.DebugPanel.Title` for Bullet’s **Samples** heading, passkey’s **Property States / (Simulated)** row, and both plain and controller UI templates, with dividers unchanged. `children` is the entire title, including inline markup; optional `detail` is supporting content at the inline end. Focused tests and package checks passed; both generated forms match the authored templates and type-check against the workspace export.
- **Template release:** Before publishing `@sys/tmpl`, pin a published `@sys/ui-components` version that includes `Title`, regenerate the bundle, and type-check both generated forms without workspace localization. This is a release prerequisite, not an open implementation item.

## Overlay layout for Bullet halos

Add `layout?: 'reserve' | 'overlay'` to `Bullet.Halo.Props`. Omission and explicit `reserve` keep the existing minimum footprint. In `overlay`, lay out and paint the dot exactly as with no halo. Center the existing Ring drawing around the painted dot, outside normal flow, without imposing the reserve minimum. The host supplies clearance and controls ancestor clipping. Keep one `Bullet.UI`, one dot paint path, and the existing ring/spin, gap, track paint, pointer, and motion behavior. Do not change BulletList in this step.

**Debug → Props:** immediately after the halo mode control, add a `Dev.Button` using `Signal.cycle` to toggle `halo.layout` between omitted (labelled `default: reserve`) and `overlay`. Keep it independent of mode and samples: changing layout while the halo is off must not turn it on. When a halo is present, project the setting onto that same subject, including the solid-track recipe. Persist through the existing attachment; old snapshots and Reset leave layout omitted. Add **Yellow · spinning ring** between Green and White in the existing 8px group. It sets paint and mode, not layout. No layout-specific sample, comparison panel, or second subject.

**Proof:** keep existing reserve regressions; cover explicit reserve versus omission and the new overlay contract. Exercise the Props control, persistence, and Reset in the specimen test. In a browser, toggle off → overlay ring → overlay spin beside a label. Measure the root, painted dot, label position, and ring bounds: only the ring extends beyond the dot. Repeat with the root styled to `0.5em` at 14px and 20px host fonts: the centers stay 7px and 10px respectively, with the ring centered and its clearance measured from the painted edge, not an assumed 8px dot. Use the existing proof route; do not add permanent preview UI.

## Per-item marker halos in BulletList

Expose the halo paint and mode on actionable items, independent of `selected`; BulletList chooses `layout: 'overlay'` when passing the halo to `Bullet.UI`. A selected item can be idle, and an unselected item can show activity. Keep caller-owned selection, activation, disabled behavior, and accessible status unchanged; the halo is decorative. Do not add list-wide activity state, an idle-space flag, or marker props on content cells.

Keep the painted center at the list’s host-relative marker size and the label in place as activity changes. Lists without halos retain their existing layout. Verify a selected idle row beside an unselected spinning row, with unchanged `aria-pressed` and activation. Check clearance from wrapped labels and focus outlines in a browser at compact, default, and larger host text sizes.

## Proof that earns its place

1. **Permanent:** keep the existing no-halo border and caller tests. Cover the integration: both modes keep the same center and reserve the full drawing diameter, including when the caller requests a smaller box. Leave first-render arc and motion-policy regressions to Ring. Do not pin SVG node order, generated classes, exact arc angle, speed or color opacities. Extend the existing specimen Reset fixture with a saved halo value; do not add a preset matrix.
2. **Browser:** place an 8px Solid white Bullet beside a label. Request an undersized root, then an oversized root. In each case measure the root, painted center, and label during ring ↔ spin: the smaller box must reserve the full halo on both axes, the larger must center the drawing without scaling, and switching modes must not shift the label or center. Separately, at a 20px host font, confirm the no-halo `0.5em` marker paints a 10px dot, not an 8px dot in a 10px slot. On Light and Dark, compare off, ring, and spin against a non-theme background: the gap shows the host, and enabling reduced motion stops rotation without hiding the arc. Repeat with an explicitly colored center: its arc must match the dot without tinting the track. Check Yellow on Light, including the stationary arc. Use a human browser pass or an authorized system browser task; record what was observed. DOM declarations alone do not prove geometry or optical quality.
3. **Commands:** from `code/sys.ui/ui-components`, run `deno task test --trace-leaks ./src/ui.react/ui/Bullet ./src/ui.react/ui/BulletList`, then `deno task check` and `deno task test --trace-leaks --reporter=dot`. Check formatting and `git diff --check`. No standalone visual test infrastructure for this change.
