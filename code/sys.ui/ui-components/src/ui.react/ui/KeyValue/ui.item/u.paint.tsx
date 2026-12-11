import { Color, css, CssVar, D, DataAttr, Str, type t } from '../common.ts';
import type { CursorArrivalCue } from '../m.Cursor/u/use.arrival.ts';
import type { Boundary } from '../m.Cursor/u/u.render.ts';
import type { DividerInk, DividerSlot } from './u.dividers.ts';

const { arrivalTint: tint, arrivalFill: fill } = CssVar;
const animation = 'keyvalue-cursor-arrival-cue';
const arrivalGradient = `linear-gradient(var(${tint}, transparent), var(${tint}, transparent))`;
const lanes = ['atom', 'key', 'value'] as const;

const keyframes = lanes.map((lane) => {
  return Str.dedent(`
    @keyframes ${animation}-${lane} {
      from { ${tint}: var(${fill}); }
      to { ${tint}: transparent; }
    }
  `);
});
const arrivalRules = Str.dedent(`
  @property ${tint} {
    syntax: '<color>';
    inherits: false;
    initial-value: transparent;
  }
`) + `\n${keyframes.join('\n')}`;

/** Share the paint rules across tables without putting a paint element in the subgrid. */
export const CursorArrivalStyles = () => (
  <style href='sys-keyvalue-cursor-arrival' precedence='default'>{arrivalRules}</style>
);

/** Compose the ink and cursor fill without adding a paint element to the item. */
export function itemPaintProps(
  cursor?: Boundary,
  currentFill?: t.Color.Rgba,
  cue?: CursorArrivalCue,
  divider?: { ink: NonNullable<DividerSlot['ink']>; fg: t.Color.Theme['fg'] },
) {
  if (!cursor?.current && !divider) return;
  const backgroundColor = cursor?.current ? currentFill : undefined;
  const lane = cursor?.currentPart ?? 'atom';
  const key = `${cursor?.encodedPath ?? ''}:${lane}`;
  const arrival = cursor?.current && cue?.key === key ? cue : undefined;
  const layers = divider ? dividerLayers(divider.ink, divider.fg) : [];
  const hasInk = layers.length > 0;
  if (!hasInk && !arrival) return cursor?.current ? { style: { backgroundColor } } : undefined;

  // CSS paints the first image on top: the flash belongs below the divider ink.
  if (arrival) layers.push({ image: arrivalGradient, size: 'auto', position: '0% 0%' });
  const background = {
    backgroundColor,
    backgroundImage: layers.map((layer) => layer.image).join(', '),
    ...(hasInk && {
      backgroundSize: layers.map((layer) => layer.size).join(', '),
      backgroundPosition: layers.map((layer) => layer.position).join(', '),
      backgroundRepeat: 'no-repeat' as const,
    }),
  };
  if (!arrival) return { style: css(background).style };

  const duration = arrival.kind === 'target-change' ? 220 : 650;
  return {
    [DataAttr.arrivalCue]: 'true',
    [DataAttr.arrivalKey]: key,
    [DataAttr.arrivalKind]: arrival.kind,
    style: css({
      ...background,
      [fill]: arrival.fill,
      // Distinct names restart the flash when the target changes lanes within the same row.
      animation: `${duration}ms ease-out ${animation}-${lane}`,
    }).style,
  };
}

function dividerLayers(ink: NonNullable<DividerSlot['ink']>, fg: t.Color.Theme['fg']) {
  const layers = [];
  if (ink.top?.opacity) layers.push(dividerLayer(ink.top, 'top', fg));
  if (ink.bottom?.opacity) layers.push(dividerLayer(ink.bottom, 'bottom', fg));
  return layers;
}

function dividerLayer(ink: DividerInk, edge: t.KeyValue.Item.DividerEdge, fg: t.Color.Theme['fg']) {
  const [left, right] = ink.x;
  const color = Color.alpha(fg, ink.opacity);
  let image = `linear-gradient(${color}, ${color})`;
  if (ink.dash) {
    const [dash, gap] = ink.dash;
    const stops = `${color} 0 ${dash}px, transparent ${dash}px ${dash + gap}px`;
    image = `repeating-linear-gradient(to right, ${stops})`;
  }
  return {
    image,
    size: `max(0px, calc(100% - ${left + right}px)) ${D.divider.thickness}px`,
    position: `left ${left}px ${edge} 0px`,
  };
}
