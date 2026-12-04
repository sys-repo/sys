import { Color, D, type t } from './common.ts';

export type Center = Pick<t.BulletProps, 'selected' | 'filled' | 'filledColor' | 'selectedColor'>;
type Sample = Readonly<Center & { id: string }>;

export const plainSelected: Sample = { id: 'Selected', selected: true, filled: false };
const selectedColors = [
  ['Green', Color.GREEN],
  ['Yellow', Color.YELLOW],
  ['Red', Color.RED],
] as const;

export const samples: readonly Sample[] = [
  { id: 'Outline', selected: false, filled: false },
  { id: 'Filled', selected: false, filled: true },
  { id: 'Solid white', selected: false, filled: true, filledColor: Color.WHITE },
  plainSelected,
  ...selectedColors.map(([name, selectedColor]) => ({
    id: `Selected · ${name}`,
    selected: true,
    filled: true,
    filledColor: Color.WHITE,
    selectedColor,
  })),
];

/** Match visible paint, ignoring the selection color while the dot is unselected. */
export function activeSampleId(center: Center) {
  if (center.selected ?? D.selected) {
    return samples.find((s) => s.selected && s.selectedColor === center.selectedColor)?.id;
  }
  if (!(center.filled ?? D.filled)) return 'Outline';
  return center.filledColor === Color.WHITE ? 'Solid white' : 'Filled';
}
