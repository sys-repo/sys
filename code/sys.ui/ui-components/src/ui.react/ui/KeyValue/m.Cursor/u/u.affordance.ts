import type React from 'react';
import { Color, D, Is, type t } from '../../common.ts';
import { DataAttr } from './u.render.ts';

export const focusReturnAttr = 'data-keyvalue-focus-return';
const keyValueRoot = `[data-component="${D.displayName}"]`;

type CursorFill = {
  readonly current: t.Color.Rgba;
  readonly part: t.Color.Rgba;
};

/** True when the actual KeyValue cursor root, not a descendant, owns DOM focus. */
export function isCursorRootFocused(root: HTMLElement | null | undefined) {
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
  const focused: CursorFill = {
    current: Color.alpha(Color.BLUE, theme.is.light ? 0.12 : 0.17),
    part: Color.ruby(0.24),
  };
  const blurred: CursorFill = {
    current: Color.alpha(theme.fg, theme.is.light ? 0.04 : 0.08),
    part: Color.ruby(0.12),
  };

  const onBlur = toFocusHandler(blurred, (root) => root.removeAttribute(focusReturnAttr));
  const onFocus = toFocusHandler(
    focused,
    (root) => root.toggleAttribute(focusReturnAttr, canCueReturn),
  );
  return {
    fill: rootFocused ? focused : blurred,
    handlers: { onFocus, onBlur },
  };
}

function toFocusHandler(
  fill: CursorFill,
  onRoot: (root: HTMLElement) => void,
): React.FocusEventHandler<HTMLElement> {
  return ({ currentTarget, target }) => {
    if (currentTarget !== target) return;
    applyCursorFill(currentTarget, fill);
    onRoot(currentTarget);
  };
}

function applyCursorFill(root: HTMLElement, fill: CursorFill) {
  const paint = (attr: string, color: t.Color.Rgba) => {
    for (const el of root.querySelectorAll<HTMLElement>(`[${attr}="true"]`)) {
      if (el.closest(keyValueRoot) === root) el.style.backgroundColor = color;
    }
  };
  paint(DataAttr.current, fill.current);
  paint(DataAttr.cellCurrent, fill.part);
}
