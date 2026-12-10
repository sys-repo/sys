import { type t } from '../common.ts';
import { type CursorArrivalCue } from '../m.Cursor/u/use.arrival.ts';
import { type ProjectionAnimationModel } from '../u/mod.ts';

export type RenderContext = Omit<t.KeyValue.ItemProps, 'item'> & {
  readonly layout: t.KeyValue.Layout;
  readonly rootItems: t.KeyValue.Item[];
  readonly cursor?: t.KeyValue.Cursor.Props;
  readonly cursorCurrentFill: t.Color.Rgba;
  readonly cursorArrival?: CursorArrivalCue;
  readonly cursorPartFill: t.Color.Rgba;
  readonly projection?: ProjectionAnimationModel;
};

export function toItemContext(ctx: RenderContext): Omit<t.KeyValue.ItemProps, 'item'> {
  return {
    enabled: ctx.enabled,
    disabledOpacity: ctx.disabledOpacity,
    mono: ctx.mono,
    truncate: ctx.truncate,
    keySelectable: ctx.keySelectable,
    layout: ctx.layout,
    size: ctx.size,
    debug: ctx.debug,
    theme: ctx.theme,
    style: ctx.style,
  };
}
