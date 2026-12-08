@sys.ui-components
spinners-ring.plan.md
- [x] 67051a657 refactor(ui-components)!: rename Spinners.Circular size to diameter
- [x] 12ff90169 chore(ui-components): scaffold the ring spinner module
- [x] 6d009914d feat(ui-components): add Dev.Caption
- [x] f8357b5ce refactor(ui-components): use Dev.Caption in specimen comparisons
- [x] 398522ac4 fix(ui-components): mute Dev.Caption by default
- [x] 4e29bf707 docs(tmpl): distinguish shared preferences from per-opening specimen controls
- [x] 6365d535a feat(ui-components): add Spinners.Ring for indeterminate activity

## What ships

`<Spinners.Ring />` draws a hollow, 22px activity indicator: a stationary circular track with a moving arc. Use it on its own or position it around another element. Ring draws the indicator; the host supplies its accessible status and decides where it belongs. Bullet’s dot, clearance, and halo placement are a separate integration. Ring takes no children and knows nothing about Bullet.

## Rendering contract

- **Size the outside, draw inward.** `diameter` sets both the natural square footprint and the outside painted diameter in CSS pixels. `thickness` sets the radial width of both strokes, capped at half the diameter. The opening is `diameter − 2 × effective thickness`: a 22px ring with a 3px stroke leaves 16px clear. If thickness is omitted, Ring chooses an optical weight (2.5px at 22px) that grows more slowly than the diameter. A host that needs exact clearance supplies both dimensions.
- **Keep paint independent of layout.** The center is transparent. With no `theme`, the arc inherits the host’s foreground and the track uses a subdued version of it. An explicit theme supplies the foreground; `arcColor` and `trackColor` override their respective paints. Caller `style` applies last.
- **Keep activity visible without motion.** The arc is present on first paint, before effects run. Only the arc rotates, and only under `prefers-reduced-motion: no-preference`. With reduced motion it stays still; `arc={false}` removes it entirely without resizing the track. The SVG is decorative and nonfocusable.

## Public surface and specimen

`RingSpinner.UI` from `@sys/ui-components/react/spinners/ring` and `Spinners.Ring` from the family are the same renderer. Importing the Ring leaf must not load the family, Bar, or Circular; importing either sibling must not load Ring.

Open the specimen on one ring. Diameter, thickness, and arc controls show the actual prop values, including `(undefined)`. **Samples → Comparison** is the opt-in view for comparing diameter, stroke, and paint on hollow rings. Only theme persists. The subject and debug panel share controls within an opening; reopening starts with one default ring, not the previous comparison.

## Landing the feature

Ship the renderer, public exports, specimen, and focused tests together. In `code/sys.ui/ui-components/src/-test/-exports.leaf.test.ts`, the only feature delta is the `spinners/ring` → `RingSpinner` row. Leave existing alias tests unchanged. Ring is a new leaf, not a migration.

Verify the final diff from `code/sys.ui/ui-components`:

```sh
deno task check --quiet
deno task test --trace-leaks src/ui.react/ui/Spinners.Ring/-test src/ui.react/ui/Spinners/-test/-exports.test.ts src/-test/-exports.leaf.test.ts
```

The checks should distinguish an incorrect drawing from an incorrect host lifetime: verify the painted edge and opening, first-frame arc and stationary track, leaf identity and isolation. Select Light and Comparison, close without Reset, then reopen both in a new host and in a new session on the same host: expect one 22px ring, Light retained, and arc and thickness unset.

In Comparison, check that the stationary arc is distinguishable at 12px in Light and Dark, and that the yellow arc remains visible on the custom surface in Light.

Earlier Chrome observations support the optical defaults: 22px/3px and 82px/5px produced 16px and 72px openings; contrasting arc paints were distinguishable and matching opaque paints blended. The stationary browser sample disabled the animation rule. It was not an OS reduced-motion run.
