import { type t } from '../common.ts';
import { type CursorArrivalCue } from '../m.Cursor/u/use.arrival.ts';

export type RenderContext = Omit<t.KeyValue.ItemProps, 'item'> & {
  readonly layout: t.KeyValue.Layout;
  readonly fg: t.Color.Theme['fg'];
  readonly rootItems: t.KeyValue.Item[];
  readonly cursor?: t.KeyValue.Cursor.Props;
  readonly cursorCurrentFill: t.Color.Rgba;
  readonly cursorArrival?: CursorArrivalCue;
  readonly cursorPartFill: t.Color.Rgba;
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
