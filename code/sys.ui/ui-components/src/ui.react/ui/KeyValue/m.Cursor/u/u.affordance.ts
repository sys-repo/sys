import type React from 'react';
import { Color, type t } from '../../common.ts';
import { DataAttr } from './u.render.ts';

export const focusReturnAccent = '--sys-keyvalue-focus-return-accent';

type CursorFill = {
  readonly current: t.Color.Rgba;
  readonly part: t.Color.Rgba;
};

/** True when the actual KeyValue cursor root, not a descendant, owns DOM focus. */
export function isCursorRootFocused(root: HTMLElement | null | undefined) {
  if (typeof document === 'undefined' || !root) return false;
  return document.activeElement === root;
}

/** Supply render fills and keep the painted cursor in sync when root focus changes. */
export function toCursorAffordance(
  theme: t.Color.Theme,
  rootFocused: boolean,
  canCueReturn: boolean,
) {
  const focused: CursorFill = {
    current: Color.alpha(theme.fg, theme.is.light ? 0.06 : 0.075),
    part: Color.ruby(0.24),
  };
  const blurred: CursorFill = {
    current: Color.alpha(theme.fg, 0.04),
    part: Color.ruby(0.12),
  };

  const onBlur = toFocusHandler(blurred, (root) => root.style.removeProperty(focusReturnAccent));
  const onFocus = toFocusHandler(focused, (root) => {
    if (canCueReturn && root.matches(':focus-visible')) {
      root.style.setProperty(focusReturnAccent, 'var(--sys-keyvalue-focus-accent)');
    }
  });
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
  const select = (selector: string) => root.querySelectorAll<HTMLElement>(selector);
  select(`[${DataAttr.current}="true"]`).forEach((el) => el.style.backgroundColor = fill.current);
  select(`[${DataAttr.cellCurrent}="true"]`).forEach((el) => el.style.backgroundColor = fill.part);
}
