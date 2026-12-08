@sys.ui-components
ring-pulse.plan.md
- [x] f5299b201 feat(ui-components): add a pulsing ring mode for indeterminate activity

## One ring, two ways to show activity

The reference is a colored dot inside a complete, matching stroke. Only the stroke changes intensity. `spin` moves a short arc around a stationary track; `pulse` gently brightens and dims an unbroken stroke; `ring` is still. Omit Bullet’s `halo` for no surround at all. There is no new spinner, geometry, status concept, or JS animation controller. This follows the landed Ring (`6365d535a`) and BulletList halo (`a25c04824`); it does not reopen either feature.

## The mode has one owner

- **Ring owns the vocabulary and motion.** Define `t.RingSpinner.Mode = 'ring' | 'spin' | 'pulse'` at the existing Ring leaf; accept `mode?: Mode`. Omitted props still spin. Preserve existing `arc` callers: if `mode` is omitted, `arc={false}` means `ring`, `true` or omitted means `spin`. An explicit `mode` is authoritative. Resolve that once in Ring, not in consumers. Teach only `mode` in new examples; no second `pulse` flag, timing knobs, or generic animation API. `Spinners.Ring` already uses the leaf's callable type.
- **Pulse the track, not the root.** Reuse the full circle, undashed and without an arc. In `pulse`, paint it with `trackColor` or full-strength `currentColor`; `arcColor` has no role. For the reference, supply the same token to `dot.fill` and `halo.trackColor`. Pulse opacity relative to the chosen paint (including its alpha), never to zero. Use a gentle eased cycle; keep cadence and opacity floor private. First paint and reduced motion show the unanimated full stroke at its bright endpoint. Scope the CSS animation to a pulse track under `prefers-reduced-motion: no-preference`; adjacent static and spinning rings must not pulse. Preserve existing `ring`/`spin` paint, transparent opening and geometry. Never pulse the dot, resize/scale the SVG, or introduce a timer.
- **Bullet owns fit, not mode translation.** Replace its local union with `mode: t.RingSpinner.Mode`, still required when a halo is present. Pass `mode: halo.mode` to Ring instead of `arc: halo.mode === 'spin'`. Keep the current geometry, reserve/overlay, pointer behavior, dot paint and spin arc-color resolution. No pulse-only branch in Bullet.
- **Lists forward intent.** Production `BulletList.Item.Action.halo` already picks `mode` and `trackColor` from `t.Bullet.Halo.Props`; `renderAction` already forwards both. Keep its fixed thin overlay and gap; no new list prop, switch or mode union. The `Dev.List` adapter is the exception: it picks only `id` and `enabled` from the action type and projects only `id`, `label`, `enabled` at runtime. Include optional `halo` in both places so specimen authors can use the same item recipe, without exposing arbitrary Bullet props. Content cells, selection, activation and accessible status are unchanged.

## Show it and prove it

- Use the existing Ring specimen control to select modes rather than having competing `arc` and `mode` controls. Put pulse in the existing Bullet and BulletList cycles: their types can flow automatically, literal choice arrays cannot. Show one matching dot/track recipe in the Bullet specimen; keep the existing `solid` recipe static. Preserve current defaults, Reset and attachment-owned persistence (Ring persists theme only).
- At the leaf, cover omitted mode, legacy `arc={false}`, explicit pulse, and explicit mode precedence. Check first paint, full stroke with custom paint, no arc, and the mode-specific motion rule. Mount static, spin and pulse together and switch modes; the spin arc alone rotates and the pulse track alone changes opacity. Test outcomes, not keyframe names or an exact cadence.
- At the list boundary, pass `{ mode: 'pulse', trackColor }` on an unselected action next to a selected idle one. Prove the **pulse** reaches the leaf (an arc-less ring alone would pass even with today's broken boolean projection), with selection, activation and overlay unchanged. Exercise the `Dev.List` adapter once; don't duplicate the leaf motion suite in either list.
- In a browser, compare normal and reduced motion, including a compact list row. Over a cycle verify that only the full stroke changes intensity, the dot and label stay put, and no arc sweeps the pulse ring. Under reduced motion confirm a visible steady stroke, not a vanished indicator. Mock style declarations do not prove animation or geometry. Run the affected component, specimen and adapter tests and the `@sys/ui-components` package type-check.

## Verification

- The affected suites passed (16 tests, 61 steps); the Ring suite (3 tests, 10 steps) and package
  type-check passed again after correcting the specimen caption and narrowing the mock motion test
  to selector isolation.
- Scotty showed varying stroke opacity on the standalone Ring and compact BulletList row, with no
  arc and unchanged geometry. The operator toggled macOS Reduce Motion on and off on the blue
  Bullet specimen: the ring stayed visible and steady with the setting on, and Scotty confirmed the
  pulse was running again with it off.
- The reduced-motion observation was on the standalone Bullet, not the compact row. No separate
  browser run exercised sibling removal or halo hit testing; the component tests cover selector
  isolation, row activation, and the pointer-inert overlay declaration.
