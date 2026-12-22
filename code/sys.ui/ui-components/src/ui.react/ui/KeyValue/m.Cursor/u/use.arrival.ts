import React from 'react';
import { Color, Obj, type t } from '../../common.ts';

export type CursorArrivalKind = 'first-adoption' | 'target-change';
export type CursorArrivalCue = {
  readonly key: string;
  readonly kind: CursorArrivalKind;
  readonly fill: t.Color.Rgba;
};

/** Flash on arrival at a local target, not when its physical position changes. */
export function useCursorArrival(args: {
  readonly current?: t.KeyValue.Cursor.Item;
  readonly mode?: t.KeyValue.Cursor.Arrival;
  readonly fg: string;
}): CursorArrivalCue | undefined {
  const previous = React.useRef<string | undefined>(undefined);
  const key = args.current && Obj.Path.encode(args.current.target.path);
  React.useEffect(() => {
    if (key) previous.current = key;
  }, [key]);

  if (!key || key === previous.current || args.mode === false) return;
  const kind = previous.current ? 'target-change' : 'first-adoption';
  const fill = Color.alpha(args.fg, kind === 'target-change' ? 0.07 : 0.24);
  return { key, kind, fill };
}
