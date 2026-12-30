import { D, Is, type t } from '../common.ts';
import { isStableId } from './u.identity.ts';

const easing = {
  linear: 'linear',
  easeIn: 'ease-in',
  easeOut: 'ease-out',
  easeInOut: 'ease-in-out',
} as const;

export type ProjectionAnimationModel = {
  readonly order: readonly string[];
  readonly transition: { readonly duration: number; readonly easing: string };
};

/** Resolve the opt-in transition only for a list whose direct children can be tracked. */
export function toProjectionAnimation(
  input: t.KeyValue.Animation | undefined,
  items: readonly t.KeyValue.Item[],
): ProjectionAnimationModel | undefined {
  if (!input || (input !== true && input.enabled === false)) return;
  const projection = input === true ? true : input.projection ?? true;
  if (!projection || (projection !== true && projection.enabled === false)) return;

  // Keep the rendered order, not a reference to a list the host may reorder in place.
  const order = items.map((item) => item.id);
  if (!order.every(isStableId) || new Set(order).size !== order.length) return;

  const defaults = D.animation.projection;
  const options = projection === true ? defaults : projection;
  const duration = Is.number(options.duration) ? Math.max(0, options.duration) : defaults.duration;
  return { order, transition: { duration, easing: easing[options.ease ?? defaults.ease] } };
}
