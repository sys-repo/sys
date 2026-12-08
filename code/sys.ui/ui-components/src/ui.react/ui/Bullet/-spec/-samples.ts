import { Color, type t } from './common.ts';

/** A specimen recipe remembers both paints while only one is visible. */
export type Center = {
  selected?: boolean;
  filled?: boolean;
  selectedColor?: t.Color.AlphaInput;
  filledColor?: t.Color.AlphaInput;
};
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

// The supplied reference pair has a 10px center inside a 28px surround at image scale.
export const referenceDiameter = 10;
export const referenceSamples: readonly Sample[] = [
  { id: 'Reference · Green', selected: true, selectedColor: Color.GREEN },
  { id: 'Reference · White', filled: true, filledColor: Color.WHITE },
];

export function visibleFill(center: Center, theme: t.Color.Theme): t.Bullet.Dot.Props['fill'] {
  if (center.selected) return center.selectedColor ?? Color.BLUE;
  if (center.filled) return center.filledColor ?? Color.alpha(theme.fg, 0.16);
  return undefined;
}

/** Match visible paint, ignoring the selection color while the dot is unselected. */
export function activeSampleId(center: Center) {
  if (center.selected) {
    return samples.find((s) => s.selected && s.selectedColor === center.selectedColor)?.id;
  }
  if (!center.filled) return 'Outline';
  return center.filledColor === Color.WHITE ? 'Solid white' : 'Filled';
}
