import { Pkg, pkg, type t } from '../common.ts';

export * from '../common.ts';
export { composeFocusReturn, FocusStyle } from '../../../m.style/m.FocusStyle/m.FocusStyle.ts';
export { A } from '../Anchor/mod.ts';
export { Button } from '../Button/mod.ts';
export { Buttons } from '../Buttons/mod.ts';

/** DOM names shared by KeyValue renderers and observers. */
export const DataAttr = {
  root: 'data-keyvalue-cursor-root',
  boundary: 'data-keyvalue-item-boundary',
  cursorPath: 'data-keyvalue-cursor-path',
  current: 'data-keyvalue-cursor-current',
  copyRow: 'data-keyvalue-copy-row',
  copySlot: 'data-keyvalue-copy-slot',
  focusReturn: 'data-keyvalue-focus-return',
  arrivalCue: 'data-keyvalue-cursor-arrival-cue',
  arrivalKey: 'data-keyvalue-cursor-arrival-key',
  arrivalKind: 'data-keyvalue-cursor-arrival-kind',
  projection: 'data-keyvalue-projection',
  selectableCell: 'data-keyvalue-selectable-cell',
} as const;

const focusPrefix = '--sys-keyvalue-focus';
export const CssVar = {
  focusPrefix,
  focusOffset: `${focusPrefix}-offset`,
  focusRest: `${focusPrefix}-rest`,
  arrivalTint: '--sys-keyvalue-cursor-arrival-tint',
  arrivalFill: '--sys-keyvalue-cursor-arrival-fill',
} as const;

type P = t.KeyValue.Props;

/**
 * Constants:
 */
const name = 'KeyValue';
const layout = {
  columnGap: 20,
  rowGap: 4,
  align: 'baseline',
} satisfies NonNullable<t.KeyValue.Layout.Common>;

export const D = {
  name,
  displayName: Pkg.toString(pkg, name, false),
  keyOpacity: 0.5,
  size: 'sm' satisfies NonNullable<P['size']>,
  mono: false satisfies NonNullable<P['mono']>,
  truncate: true satisfies NonNullable<P['truncate']>,
  enabled: true satisfies NonNullable<P['enabled']>,
  defaults: { disabledOpacity: 0.5 } satisfies NonNullable<t.KeyValue.Defaults>,
  copy: { gutter: 20, glyphSize: { xs: 10, sm: 12, md: 14 } },
  divider: { thickness: 1, opacity: 0.14 },
  spacer: { kind: 'spacer', size: 8 } satisfies NonNullable<t.KeyValue.Item.Spacer>,
  animation: { projection: { duration: 180 as t.Msecs, ease: 'easeOut' } },
  layout: {
    default: 'spaced' as const,
    spaced: { kind: 'spaced', ...layout } satisfies NonNullable<t.KeyValue.Layout.Spaced>,
    table: {
      kind: 'table',
      keyMax: '24ch',
      keyAlign: 'left',
      ...layout,
    } satisfies NonNullable<t.KeyValue.Layout.Table>,
  },
} as const;
export const DEFAULTS = D;

/** Every table has a component root, whether or not it has a cursor. */
export const keyValueRootSelector = `[data-component="${D.displayName}"]`;
