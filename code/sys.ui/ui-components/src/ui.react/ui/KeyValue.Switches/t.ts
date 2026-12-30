import type { t } from './common.ts';

/**
 * A table of labeled on/off settings.
 */
export declare namespace KeyValueSwitches {
  /** Public runtime surface for `KeyValue.Switches`. */
  export type Lib = {
    readonly UI: t.FC<Props>;
    readonly toItem: ToItem;
    readonly toItems: ToItems;
    readonly Is: Is.Lib;
  };

  /**
   * With `cursor.entry` set to `'click'`, clicking a label selects the row instead of toggling it.
   * Use Space on the focused table or activate the switch from the keyboard.
   */
  export type Props = Omit<t.KeyValue.Props, 'items'> & {
    /** Ordered switch rows rendered through `KeyValue.UI`. */
    items?: Item[];
    /** Default switch options for every row; item options override these. */
    switch?: Item.SwitchOptions;
    /** Receive toggle requests from rows without their own handler. Set the row's value to accept. */
    onToggle?: Item.Toggle.Handler;
  };

  /** Ordered switch item input mapped into `KeyValue` items. */
  export type Item = Row | t.KeyValue.Item.Hr | Group;

  /** Recursive switch item group mapped into a `KeyValue` group. */
  export type Group = {
    /** Stable identity for the group as an atomic direct child. */
    id: string;
    /** Recursive group marker. */
    kind: 'group';
    /** Ordered child switch items owned by this group. */
    items: Item[];
  };

  /** Ordered switch row input mapped into a `KeyValue` row. */
  export type Row = {
    /** Stable identity and fallback label. */
    id: string;
    /** Display label; defaults to `id`. */
    label?: t.ReactNode;
    /** Current switch value. */
    value?: boolean;
    /** A switch also requires an enabled table and a row or table `onToggle` handler. */
    enabled?: boolean;
    /** Native tooltip for the switch control. */
    tooltip?: string;
    /** Per-row switch options overriding component defaults. */
    switch?: Item.SwitchOptions;
    /** Row-level opacity forwarded to the underlying `KeyValue` row. */
    opacity?: t.KeyValue.Item.Row['opacity'];
    /** Horizontal spacing forwarded to the underlying `KeyValue` row. */
    x?: t.KeyValue.Item.Row['x'];
    /** Vertical spacing forwarded to the underlying `KeyValue` row. */
    y?: t.KeyValue.Item.Row['y'];
    /** Overrides the table handler. Set `value` to `e.next` to accept the change. */
    onToggle?: Item.Toggle.Handler;
  };

  /** Convert one switch row input into a `KeyValue` row. */
  export type ToItem = (item: Row, options?: ToItem.Options) => t.KeyValue.Item.Row;

  /** Convert switch inputs into `KeyValue` items. */
  export type ToItems = (items?: Item[], options?: ToItems.Options) => t.KeyValue.Item[];

  /** Switch item type guards. */
  export namespace Is {
    /** Public runtime surface for switch item guards. */
    export type Lib = {
      readonly hr: (item: Item) => item is t.KeyValue.Item.Hr;
      readonly group: (item: Item) => item is Group;
      readonly row: (item: Item) => item is Row;
    };
  }

  /**
   * Item-local details.
   */
  export namespace Item {
    /** Appearance options forwarded to the rendered switch control. */
    export type SwitchOptions = Pick<
      t.Switch.Props,
      'width' | 'height' | 'transitionSpeed' | 'track' | 'thumb'
    >;

    /** Switch row toggle intent. */
    export namespace Toggle {
      /** Receive switch row toggle intent. */
      export type Handler = (e: Args) => void;

      /** Data-only switch toggle command shape. */
      export type Command = {
        readonly name: 'keyvalue-switches:toggle';
        readonly payload: {
          readonly target: t.KeyValue.Cursor.Target;
          readonly next?: boolean;
        };
      };

      /** `pointer` includes keyboard and assistive clicks; `cursor-keyboard` is Space on the table. */
      export type Source =
        | { readonly kind: 'pointer'; readonly event: t.ReactMouseEvent }
        | { readonly kind: 'cursor-keyboard'; readonly event: t.ReactKeyboardEvent }
        | { readonly kind: 'cmd' };

      /** Toggle payload carrying the row context and next switch value. */
      export type Args = {
        readonly current: boolean;
        readonly next: boolean;
        readonly item: KeyValueSwitches.Row;
        /** Index within the row's containing switch item list. */
        readonly index: number;
        /** Command-shaped toggle intent, independent of the input source. */
        readonly command: Command;
        /** How the toggle was requested, not which device was used. */
        readonly source: Source;
        /** The click event when `source.kind` is `pointer`. */
        readonly synthetic?: t.ReactMouseEvent;
      };
    }
  }

  /**
   * Single-item conversion details.
   */
  export namespace ToItem {
    /** Options for converting one switch item. */
    export type Options = ToItems.Options & { index?: number };
  }

  /**
   * Multi-item conversion details.
   */
  export namespace ToItems {
    /** Options shared while converting switch items. */
    export type Options = {
      enabled?: boolean;
      theme?: t.CommonTheme;
      switch?: Item.SwitchOptions;
    };
  }
}
