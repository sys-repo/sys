import {
  Color,
  composeFocusReturn,
  css,
  CssVar,
  DataAttr,
  FocusStyle,
  Is,
  Num,
  Obj,
  Style,
  type t,
} from '../common.ts';
import { toDividerScope, toLayoutRowGap } from '../ui.item/u.dividers.ts';
import { toCssSize, toFont } from './u.style.ts';

type Args = Pick<t.KeyValue.Props, 'size' | 'mono' | 'style'> & {
  theme: t.Color.Theme;
  layout: t.KeyValue.Layout;
  debug: boolean;
  items: readonly t.KeyValue.Item[];
  navigable: boolean;
  hasLocalCurrent: boolean;
};

const rootOutline = FocusStyle.outline(CssVar.focusPrefix);

/** Resolve the root grid and its divider slots from the same gap budget. */
export function toRootStyle(args: Args) {
  const { theme, layout, items, debug, navigable, hasLocalCurrent } = args;
  const layoutGap = toLayoutRowGap(layout);
  const caller: t.Style.Value = css(args.style).style;
  const gap = toRootGap(layoutGap, caller);
  const dividers = toDividerScope(items, gap.row);
  // Use longhands when consuming a shorthand; CSS class caching is not declaration-order based.
  const style = dividers?.splitGap
    ? {
      ...caller,
      gap: undefined,
      rowGap: 0,
      ...(!Is.nil(gap.column) && { columnGap: gap.column }),
    }
    : args.style;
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
    rowGap: layoutGap,
  });

  if (!navigable) return { className: css(base, style).class, dividers };
  const paint = {
    ...rootOutline.paint,
    defaults: {
      ...rootOutline.paint.defaults,
      [CssVar.focusOffset]: '3px',
      // After focus returns, the current row carries focus in place of a persistent table ring.
      ...(hasLocalCurrent ? { [CssVar.focusRest]: 'transparent' } : {}),
    },
  };
  const className = composeFocusReturn({ base, style, paint }, {
    attribute: DataAttr.focusReturn,
    hasCurrent: hasLocalCurrent,
  }).class;
  return { className, dividers };
}

type RootGap = { row: t.Pixels | null; column?: string };
const nativeGap: RootGap = { row: null };

/** Leave gap values that depend on the CSS cascade or box geometry in the grid. */
function toRootGap(layoutGap: t.Pixels, style: t.Style.Value): RootGap {
  const ambiguous = (s: t.Style.Props) =>
    [s.gridGap, s.gridRowGap, s.all].some((v) => !Is.nil(v)) ||
    (!Is.nil(s.gridColumnGap) && !Is.nil(s.gap));
  if (ambiguous(style)) return nativeGap;
  for (const key of Obj.keys(style)) {
    if (!Style.Dom.PseudoClass.isClass(key) || key.startsWith('::')) continue;
    const state = style[key];
    if (state && (ambiguous(state) || !Is.nil(state.rowGap) || !Is.nil(state.gap))) {
      return nativeGap;
    }
  }

  // The base declares rowGap before caller styles, so the caller's gap shorthand wins.
  const value = style.gap ?? style.rowGap;
  if (Is.nil(value)) return { row: layoutGap };
  const shorthand = !Is.nil(style.gap);
  const terms = `${value}`.trim().split(/\s+/);
  const px = /^(?:0|(?:\d+(?:\.\d+)?|\.\d+)px)$/i;
  if (terms.length > (shorthand ? 2 : 1) || !terms.every((term) => px.test(term))) return nativeGap;
  const [first, second = first] = terms;
  const row = parseFloat(first);
  return Num.Is.finite(row) ? { row, column: shorthand ? second : undefined } : nativeGap;
}
