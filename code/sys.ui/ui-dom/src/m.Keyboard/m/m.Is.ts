import { type t, UserAgent } from '../common.ts';
import { Util } from '../u/mod.ts';

/** Keyboard predicate helpers for modifiers and shortcuts. */
export const Is: t.Keyboard.Is.Lib = {
  command(input, options = {}) {
    const modifiers = Util.toModifiers(input);
    if (!modifiers) return false;

    const ua = options.ua ?? UserAgent.current;
    const cmd = ua.is.apple
      ? modifiers.meta //   ⌘ on Apple devices
      : modifiers.ctrl; //  Ctrl everywhere else.

    return cmd ?? false;
  },

  modified(input) {
    const modifiers = Util.toModifiers(input);
    if (!modifiers) return false;
    return Object.values(modifiers ?? {}).some(Boolean);
  },

  copy(e, options = {}) {
    if (!e || e.modifiers.shift) return false;
    return (e.key === 'c' || e.key === 'C') && Is.command(e.modifiers, options);
  },
};
