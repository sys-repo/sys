@sys.ui-components
focus-style-contract.plan.md
- [x] 69ddd8543 fix(ui-components): require a forced-colours outline and preserve child focus activation

## Decision

Keep the existing CSS and visual defaults. This change tightens one public type and documents one
reserved CSS property; it does not add a new way to hide a focus indicator.

1. **Require the forced-colours outline.** In `src/m.style/m.FocusStyle/t.ts`, make
   `Paint.forcedColors.outline` required and non-nullable using the existing outline value type.
   Keep `outlineOffset` and `boxShadow` optional. External recipes that omit the outline must
   supply one, for example `2px solid Highlight`. The type requires a declaration; choosing a
   visible system-colour stroke remains the recipe author's responsibility. No CSS parsing or
   runtime default.
2. **Reserve opacity on the dedicated child indicator.** For `FocusStyle.compose({ via })`, the
   host's native `:focus-visible` binding owns the indicator leaf's element opacity: unbound or
   inactive is 0; active is 1. Document the reservation in the child contract and module example.
   To dim the normal indicator, use alpha in the settled outline or shadow colour, not opacity on
   the leaf. Setting or animating leaf opacity (including through a pseudo-class) is unsupported:
   CSS can override the binding, and the composer does not sanitize or enforce this restriction.
   This is not a restriction on the host's opacity or on self-painted controls.

Leave both overloads, activation keys, self-target overrides, reduced-motion and forced-colours
rules, timing, and settled palette unchanged. No container query, component prop, or browser trial.

## Verification after the change

- In `src/m.style/m.FocusStyle/-test/-.test.ts`, check that empty, shadow-only, and explicitly
  undefined forced-colours outlines are rejected at compile time. Reuse the existing positive
  custom-outline case. Keep the existing child activation test for inactive/active values and
  verify that a translucent settled stroke leaves that binding intact.
- From `code/sys.ui/ui-components`, run `deno task check` and
  `deno task test --trace-leaks ./src/m.style/m.FocusStyle/-test`. Report the actual results.
  These verify types and generated declarations; no claim about observed browser pixels is needed
  because this change does not alter the rendering path.
