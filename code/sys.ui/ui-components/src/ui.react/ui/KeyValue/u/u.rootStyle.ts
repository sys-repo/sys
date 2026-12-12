import { Color, composeFocusReturn, css, CssVar, DataAttr, FocusStyle, type t } from '../common.ts';
import { toDividerScope, toLayoutRowGap } from '../ui.item/u.dividers.ts';
import { toCssSize, toFont } from './u.style.ts';

type Args = Pick<t.KeyValue.Props, 'size' | 'mono'> & {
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
  const rowGap = toLayoutRowGap(layout);
  const dividers = toDividerScope(items, rowGap);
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
    rowGap: dividers?.splitGap ? 0 : rowGap,
  });

  if (!navigable) return { className: base.class, dividers };
  const paint = {
    ...rootOutline.paint,
    defaults: {
      ...rootOutline.paint.defaults,
      [CssVar.focusOffset]: '3px',
      // After focus returns, the current row carries focus in place of a persistent table ring.
      ...(hasLocalCurrent ? { [CssVar.focusRest]: 'transparent' } : {}),
    },
  };
  const className = composeFocusReturn({ base, paint }, {
    attribute: DataAttr.focusReturn,
    hasCurrent: hasLocalCurrent,
  }).class;
  return { className, dividers };
}
