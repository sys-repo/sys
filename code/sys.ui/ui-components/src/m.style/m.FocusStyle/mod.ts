/**
 * @module
 * Shared CSS focus arrival; each control or indicator selects its paint.
 * `outline(prefix)` supplies the common Button/Anchor outline recipe with control-owned tokens.
 *
 * Without `via`, the target paints its own native `:focus-visible` indication.
 * With `via`, an ancestor's native `:focus-visible` activates a separate indicator.
 *
 * Immediate arrival paint → 70ms hold → 220ms ease-out to ordinary settled paint.
 * Reduced motion skips arrival. Custom recipes must declare a visible outline in `forcedColors`,
 * for example `2px solid Highlight`; a shadow alone is not a fallback.
 * Pass all indicator styling into `compose`, then apply its class directly. Recomposition
 * through `css(...)` cannot carry the final class's scoped preference rules.
 *
 * @example
 * An independently painted child, activated by its host's native focus-visible condition.
 * ```ts
 * import { FocusStyle } from '@sys/ui-components/style/focus';
 * import { css } from '@sys/ui-css';
 *
 * const child = FocusStyle.compose({
 *   via: '--example-focus',
 *   base: { position: 'absolute', inset: 0, pointerEvents: 'none' },
 *   paint: {
 *     arrival: { outlineColor: 'blue' },
 *     // Dim the stroke colour, not the indicator element's opacity (reserved for activation).
 *     settled: { outline: '2px solid rgb(0 0 255 / 35%)', outlineOffset: '2px' },
 *     forcedColors: { outline: '2px solid Highlight', outlineOffset: '2px' },
 *   },
 * });
 * const host = css({
 *   position: 'relative',
 *   ...child.activation,
 *   // Preserve activation: css(...) replaces nested blocks rather than merging them.
 *   ':focus-visible': { ...child.activation[':focus-visible'], outline: 'none' },
 * });
 * // Apply host.class to the focusable ancestor; child.class directly to its indicator.
 * // The indicator is hidden/inactive otherwise. Entry selects arrival; departure removes it.
 * // While focused, settled paint remains visible even when motion is disabled.
 * ```
 */
export { FocusStyle } from './m.FocusStyle.ts';
