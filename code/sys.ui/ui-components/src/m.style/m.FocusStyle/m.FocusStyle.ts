import { css, Is, Obj, Style, type t } from './common.ts';
import { outline } from './u.outline.ts';

type Input = t.FocusStyle.Input & { via?: `--${string}` };
type FocusReturn = {
  attribute: `data-${string}`;
  hasCurrent: boolean;
};

const animationVar = '--sys-focus-animation';
const returnOutline = '--sys-focus-return-outline';
// Backwards fill shows arrival during the hold; name last keeps preference-mode `none` unambiguous.
const animation = `220ms ease-out 70ms 1 normal backwards running var(${animationVar})`;

/**
 * One focus-arrival policy, composed at the final paint target.
 */
export const FocusStyle: t.FocusStyle.Lib = { outline, compose };

/**
 * Helpers:
 */
export function compose(input: t.FocusStyle.Input & { via: `--${string}` }): t.FocusStyle.Child;
/** The internal registration hook runs only when the composed root owns default focus paint. */
export function compose(
  input: t.FocusStyle.Input,
  register?: (selector: string) => void,
): t.FocusStyle.Target;
export function compose(
  input: Input,
  register?: (selector: string) => void,
): t.FocusStyle.Target | t.FocusStyle.Child {
  return composeTarget(input, { register });
}

/** Internally opt an outline into a root-focus cue, without changing native focus policy. */
export function composeFocusReturn(input: t.FocusStyle.Input, focusReturn: FocusReturn) {
  return composeTarget(input, { focusReturn });
}

function composeTarget(
  input: Input,
  options: { register?: (selector: string) => void; focusReturn?: FocusReturn },
): t.FocusStyle.Target | t.FocusStyle.Child {
  const { base, style, paint, via } = input;
  const { focusReturn, register } = options;
  const caller: t.Style.Value = css(style).style;
  if (!via && Obj.hasOwn(caller, ':focus-visible')) return { class: css(base, style).class };

  // Match the substrate's direct pseudo-class rules, not nested or pseudo-element targets.
  const ownsAnimation = hasAnimation(caller) || Obj.keys(caller).some((key) => {
    if (!Style.Dom.PseudoClass.isClass(key) || key.startsWith('::')) return false;
    const pseudo = caller[key];
    return !Is.nil(pseudo) && hasAnimation(pseudo);
  });
  const recipe = toPaint(paint);
  const active = { ...paint.settled, animation: ownsAnimation ? undefined : animation };
  const root = css(
    base,
    paint.defaults,
    recipe.variables,
    focusReturn && { [returnOutline]: focusReturn.hasCurrent ? paint.settled.outline : 'none' },
    { [animationVar]: via ? `var(${via}, none)` : recipe.name },
    via ? { ...active, opacity: `var(${via}-visible, 0)` } : { ':focus-visible': active },
    style,
  );

  // Preserve the original input: template normalization can otherwise erase an explicit clear.
  if (!via && !Obj.hasOwn(root.style, ':focus-visible')) return { class: css(base, style).class };

  const target = { class: root.class };
  const selector = `.${target.class}`;
  const sheet = Style.Dom.stylesheet();
  if (recipe.name !== 'none') {
    // From-only frames settle to ordinary declarations, never a forwards-filled appearance.
    sheet.rule('from', recipe.from, { context: `@keyframes ${recipe.name}` });
  }
  sheet.rule(selector, { [animationVar]: 'none' }, {
    context: '@media (prefers-reduced-motion: reduce)',
  });
  sheet.rule(selector, { [animationVar]: 'none' }, {
    context: '@media (forced-colors: active)',
  });
  sheet.rule(via ? selector : `${selector}:focus-visible`, recipe.forced, {
    context: '@media (forced-colors: active)',
  });

  if (!via) {
    const ownsFocus = Obj.hasOwn(caller, ':focus') || Obj.hasOwn(caller, ':focus-within');
    if (focusReturn && !ownsAnimation && !ownsFocus) {
      const returning = `${selector}[${focusReturn.attribute}]`;
      const normal = {
        context: '@media (prefers-reduced-motion: no-preference) and (forced-colors: none)',
      };
      // Focus starts the animation; changing the cursor may change the stroke, not restart it.
      sheet.rule(returning, { animation }, normal);
      sheet.rule(`${returning}:where(:not(:focus-visible))`, {
        outline: `var(${returnOutline})`,
        outlineOffset: paint.settled.outlineOffset,
      }, normal);
    }
    register?.(`${selector}:focus-visible`);
    return target;
  }
  const visible: `--${string}` = `${via}-visible`;
  const inactive: t.Style.Props = { [via]: 'none', [visible]: 0 };
  const focused: t.Style.Props = { [via]: recipe.name, [visible]: 1 };
  return { ...target, activation: { ...inactive, ':focus-visible': focused } };
}

/** Any explicit animation setting reserves the target's animation channel for the caller. */
function hasAnimation(style: t.Style.Props): boolean {
  const property = /^(?:animation|WebkitAnimation|MozAnimation|msAnimation|OAnimation)/;
  return Obj.keys(style).some((key) => property.test(key) && !Is.nil(style[key]));
}

/** Separate stable paint structure from target-local values, including preference-only paint. */
function toPaint(paint: t.FocusStyle.Paint) {
  const arrival = [['outlineColor', 'outline'], ['boxShadow', 'shadow']] as const;
  const forcedColors = [
    ['outline', 'outline'],
    ['outlineOffset', 'offset'],
    ['boxShadow', 'shadow'],
  ] as const;
  const variables: t.Style.Props = {};
  const from: t.Style.Props = {};
  const forced: t.Style.Props = {};
  const parts: string[] = [];
  for (const [key, part] of arrival) {
    const value = paint.arrival[key];
    if (Is.nil(value)) continue;
    const variable: `--${string}` = `--sys-focus-arrival-${part}`;
    variables[variable] = value;
    from[key] = `var(${variable})`;
    parts.push(part);
  }
  for (const [key, part] of forcedColors) {
    const value = paint.forcedColors[key];
    if (Is.nil(value)) continue;
    const variable: `--${string}` = `--sys-focus-forced-${part}`;
    // Custom properties are unitless in ui-css; this one represents an outline-offset length.
    variables[variable] = key === 'outlineOffset' && Is.number(value) ? `${value}px` : value;
    forced[key] = `var(${variable})`;
  }
  const name = parts.length ? `sys-focus-arrival-${parts.join('-')}` : 'none';
  return { variables, from, forced, name };
}
