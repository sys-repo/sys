import type React from 'react';
import { Color, type t } from '../../common.ts';
import { DataAttr } from './u.render.ts';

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
export function toCursorAffordance(theme: t.Color.Theme, rootFocused: boolean) {
  const focused: CursorFill = {
    current: Color.alpha(theme.fg, theme.is.light ? 0.06 : 0.075),
    part: Color.ruby(0.24),
  };
  const blurred: CursorFill = {
    current: Color.alpha(theme.fg, 0.04),
    part: Color.ruby(0.12),
  };
  return {
    fill: rootFocused ? focused : blurred,
    handlers: { onFocus: toFocusHandler(focused), onBlur: toFocusHandler(blurred) },
  };
}

function toFocusHandler(fill: CursorFill): React.FocusEventHandler<HTMLElement> {
  return ({ currentTarget, target }) => {
    if (currentTarget === target) applyCursorFill(currentTarget, fill);
  };
}

function applyCursorFill(root: HTMLElement, fill: CursorFill) {
  const select = (selector: string) => root.querySelectorAll<HTMLElement>(selector);
  select(`[${DataAttr.current}="true"]`).forEach((el) => el.style.backgroundColor = fill.current);
  select(`[${DataAttr.cellCurrent}="true"]`).forEach((el) => el.style.backgroundColor = fill.part);
}
