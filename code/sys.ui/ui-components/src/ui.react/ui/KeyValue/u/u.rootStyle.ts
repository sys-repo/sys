import { Color, css, FocusStyle, type t } from '../common.ts';
import { focusReturnAccent } from '../m.Cursor/u/u.affordance.ts';
import { toCssSize, toFont } from './u.style.ts';

type Args = Pick<t.KeyValue.Props, 'size' | 'mono' | 'style'> & {
  theme: t.Color.Theme;
  layout: t.KeyValue.Layout;
  debug: boolean;
  navigable: boolean;
  hasLocalCurrent: boolean;
};

const rootOutline = FocusStyle.outline('--sys-keyvalue-focus');

/** Compose the final root class for either static or reorder rendering. */
export function toRootClass(args: Args): t.Style.Classname {
  const { theme, layout, debug, navigable, hasLocalCurrent, style } = args;
  const { fontSize, fontFamily } = toFont(args);
  const isTable = layout.kind === 'table';
  const keyTrack = isTable && layout.keyMax
    ? `fit-content(${toCssSize(layout.keyMax)})`
    : 'max-content';

  const base = css({
    position: 'relative',
    userSelect: 'none',
    boxSizing: 'border-box',
    backgroundColor: Color.ruby(debug),
    color: theme.fg,
    fontSize,
    fontFamily,
    lineHeight: 1.35,
    outline: 'none',
    borderRadius: navigable ? 3 : undefined,
    display: 'grid',
    gridTemplateColumns: isTable ? `${keyTrack} 1fr` : undefined,
    columnGap: isTable ? (layout.columnGap ?? 12) : undefined,
    rowGap: layout.rowGap ?? 4,
  });

  if (!navigable) return css(base, style).class;
  return FocusStyle.compose({
    base,
    style,
    paint: {
      ...rootOutline.paint,
      // With a current row, only a keyboard focus arrival supplies ink; let the row carry focus
      // afterward. Keep the shared geometry, animation, caller overrides, and forced-colors ring.
      arrival: hasLocalCurrent
        ? { outlineColor: `var(${focusReturnAccent})` }
        : rootOutline.paint.arrival,
      defaults: {
        ...rootOutline.paint.defaults,
        '--sys-keyvalue-focus-offset': '3px',
        [focusReturnAccent]: 'transparent',
        ...(hasLocalCurrent ? { '--sys-keyvalue-focus-rest': 'transparent' } : {}),
      },
    },
  }).class;
}
