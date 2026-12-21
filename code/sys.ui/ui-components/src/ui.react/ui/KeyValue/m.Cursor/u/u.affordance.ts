import type React from 'react';
import { Color, DataAttr, Is, keyValueRootSelector, type t } from '../../common.ts';

/** True when the actual KeyValue cursor root, not a descendant, owns DOM focus. */
export function isCursorRootFocused(root: Element | null | undefined) {
  if (Is.nil(root)) return false;
  // The document reports the shadow host rather than the focused root within it.
  const scope = root.getRootNode();
  return 'activeElement' in scope && scope.activeElement === root;
}

/** Supply render fills and keep the painted cursor in sync when root focus changes. */
export function toCursorAffordance(
  theme: t.Color.Theme,
  rootFocused: boolean,
  canCueReturn: boolean,
) {
  const focused = Color.alpha(Color.BLUE, theme.is.light ? 0.12 : 0.17);
  const blurred = Color.alpha(theme.fg, theme.is.light ? 0.04 : 0.08);

  const onBlur = toFocusHandler(blurred, (root) => root.removeAttribute(DataAttr.focusReturn));
  const onFocus = toFocusHandler(
    focused,
    (root) => root.toggleAttribute(DataAttr.focusReturn, canCueReturn),
  );
  return {
    fill: rootFocused ? focused : blurred,
    handlers: { onFocus, onBlur },
  };
}

function toFocusHandler(
  fill: t.Color.Rgba,
  onRoot: (root: HTMLElement) => void,
): React.FocusEventHandler<HTMLElement> {
  return ({ currentTarget, target }) => {
    if (currentTarget !== target) return;
    const selector = `[${DataAttr.current}="true"]`;
    for (const el of currentTarget.querySelectorAll<HTMLElement>(selector)) {
      if (el.closest(keyValueRootSelector) === currentTarget) el.style.backgroundColor = fill;
    }
    onRoot(currentTarget);
  };
}
