import { Color, type t } from './common.ts';

/** Omit paint for an outline; muted paint follows the specimen theme. */
export type Paint = t.Bullet.Dot.Props['fill'] | 'muted';
type Sample = Readonly<{ id: string; paint: Paint }>;

export const samples: readonly Sample[] = [
  { id: 'Outline', paint: undefined },
  { id: 'Muted fill', paint: 'muted' },
  { id: 'White', paint: Color.WHITE },
  { id: 'Blue', paint: Color.BLUE },
  { id: 'Green', paint: Color.GREEN },
  { id: 'Yellow', paint: Color.YELLOW },
  { id: 'Red', paint: Color.RED },
];

type HaloMode = t.Bullet.Halo.Props['mode'] | 'solid';
export type ReferenceSample = Sample & { readonly halo: HaloMode };
export const referenceSamples: readonly ReferenceSample[] = [
  { id: 'Green · solid ring', paint: Color.GREEN, halo: 'solid' },
  { id: 'Yellow · spinning ring', paint: Color.YELLOW, halo: 'spin' },
  { id: 'Blue · pulsing ring', paint: Color.BLUE, halo: 'pulse' },
  { id: 'White · quiet ring', paint: Color.WHITE, halo: 'ring' },
];

export function visibleFill(paint: Paint, theme: t.Color.Theme): t.Bullet.Dot.Props['fill'] {
  return paint === 'muted' ? Color.alpha(theme.fg, 0.16) : paint;
}
