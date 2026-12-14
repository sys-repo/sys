import { css, Str, type t } from '../common.ts';
import type { CursorArrivalCue } from '../m.Cursor/u/use.arrival.ts';
import type { Boundary } from '../m.Cursor/u/u.render.ts';

const tint = '--sys-keyvalue-cursor-arrival-tint';
const fill = '--sys-keyvalue-cursor-arrival-fill';
const animation = 'keyvalue-cursor-arrival-cue';
const lanes = ['atom', 'key', 'value'] as const;

const keyframes = lanes.map((lane) => {
  return Str.dedent(`
    @keyframes ${animation}-${lane} {
      from { ${tint}: var(${fill}); }
      to { ${tint}: transparent; }
    }
  `);
});
const rules = Str.dedent(`
  @property ${tint} {
    syntax: '<color>';
    inherits: false;
    initial-value: transparent;
  }
`) + `\n${keyframes.join('\n')}`;

/** Share the paint rules across tables without putting a paint element in the subgrid. */
export const CursorArrivalStyles = () => (
  <style href='sys-keyvalue-cursor-arrival' precedence='default'>{rules}</style>
);

/** The row itself paints the flash; inserting an overlay can invalidate WebKit's subgrid tracks. */
export function cursorPaintProps(
  cursor?: Boundary,
  backgroundColor?: t.Color.Rgba,
  arrival?: CursorArrivalCue,
) {
  if (!cursor?.current) return;
  const lane = cursor.currentPart ?? 'atom';
  const key = `${cursor.encodedPath ?? ''}:${lane}`;
  if (arrival?.key !== key) return { style: { backgroundColor } };

  const duration = arrival.kind === 'target-change' ? 220 : 650;
  const gradient = `var(${tint}, transparent)`;
  return {
    'data-keyvalue-cursor-arrival-cue': 'true',
    'data-keyvalue-cursor-arrival-key': key,
    'data-keyvalue-cursor-arrival-kind': arrival.kind,
    style: css({
      backgroundColor,
      backgroundImage: `linear-gradient(${gradient}, ${gradient})`,
      [fill]: arrival.fill,
      // Distinct names restart the flash when the target changes lanes within the same row.
      animation: `${duration}ms ease-out ${animation}-${lane}`,
    }).style,
  };
}
