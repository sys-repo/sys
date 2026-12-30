import type React from 'react';
import type { t } from '../common.ts';

/**
 * Key/value rows and groups.
 */
export declare namespace KeyValue {
  /**
   * Public module surface.
   */
  export type Lib = {
    readonly UI: React.FC<Props>;
    readonly ActionButton: React.FC<ActionButton.Props>;
    /** Muted placeholder for an explicitly absent value. */
    readonly EmptyValue: React.FC;
    readonly Cursor: Cursor.Lib;
    readonly Switches: Switches.Lib;
    fromObject: FromObject;
  };

  /** Size flags. */
  export type Size = 'xs' | 'sm' | 'md';

  /** Item kinds. */
  export type Item = Item.Row | Item.Title | Item.Hr | Item.Spacer | Item.Group;

  /** KeyValue item-shape type family. */
  export namespace Item {
    /** Spacing offset around an item. */
    export type Spacing = t.Pixels | [t.Pixels, t.Pixels] | readonly [t.Pixels, t.Pixels];

    /**
     * Optional opacity overrides for key/value pairs.
     * - Single number: applied uniformly to both key and value.
     * - Object: per-side overrides (k = key, v = value).
     */
    export type Opacity = t.Percent | { readonly k?: t.Percent; readonly v?: t.Percent };

    /** Top or bottom edge of a row. */
    export type DividerEdge = 'top' | 'bottom';

    /** A 1px theme-foreground rule with its own space outside the row padding, inset by `x`. */
    export type Divider = DividerEdge | {
      readonly edge: DividerEdge;
      /** Ink opacity; omit for the muted default. */
      readonly opacity?: t.Percent;
      /** Positive finite ink/gap lengths in CSS pixels; omitted or invalid lengths give a solid rule. */
      readonly dash?: readonly [ink: t.Pixels, gap: t.Pixels];
    };

    /** Copy caller-supplied data with feedback owned by the row. */
    export type Copy = {
      /** Accessible name describing what this action copies. */
      readonly label: string;
      /** Return the actual write promise. Reject to report failure. */
      readonly write: t.CopyButton.OnCopy;
      /**
       * Change when a row or reused position copies a new subject. Retires a held press and
       * feedback without replacing cells or cancelling a write already in progress.
       */
      readonly revision?: number;
    };

    /** A single key/value row. */
    export type Row = {
      readonly id?: string;
      readonly kind?: 'row';
      readonly k: React.ReactNode;
      readonly v?: React.ReactNode;
      readonly mono?: boolean;
      readonly truncate?: boolean;
      readonly x?: Spacing; // spacing: [left, right]
      readonly y?: Spacing; // spacing: [top, bottom]
      /** Marks a row edge without starting a new cursor block. Declare a shared edge on one row only. */
      readonly divider?: Divider;
      /** Outside the Tab order. Leave 20px clear beyond the inline end for the Copy button. */
      readonly copy?: Copy;
      /**
       * Row-level opacity overrides.
       * - Number: dims both key and value by this factor.
       * - Object: per-side overrides (k = key, v = value).
       */
      readonly opacity?: Opacity;
      /**
       * Optional link wrapper for row cells.
       * - `string`/`boolean`/props object → applies to `v` (value) side by default.
       * - `{ k, v }` → per-side configuration.
       */
      readonly href?: Link.Href;

      /** CSS `user-select` override for the value cell only. */
      userSelect?: t.Style.Props['userSelect'];
    };

    /** A section title. */
    export type Title = {
      readonly id?: string;
      readonly kind: 'title';
      readonly v: React.ReactNode | [React.ReactNode, React.ReactNode];
      readonly x?: Spacing; // spacing: [left, right]
      readonly y?: Spacing; // spacing: [top, bottom]
    };

    /** A separate horizontal rule that divides sibling items into cursor-navigation blocks. */
    export type Hr = {
      readonly id?: string;
      readonly kind: 'hr';
      readonly thickness?: t.Pixels;
      readonly opacity?: t.Percent;
      readonly x?: Spacing; // spacing: [left, right]
      readonly y?: Spacing; // spacing: [top, bottom]
    };

    /** A vertical spacer (extra gap between items). */
    export type Spacer = {
      readonly id?: string;
      readonly kind: 'spacer';
      readonly size?: number | string;
    };

    /** A recursive item group that moves as one direct child. */
    export type Group = {
      readonly id: string;
      readonly kind: 'group';
      readonly items: KeyValue.Item[];
    };
  }

  /** Link type details. */
  export namespace Link {
    /** Link opening target. */
    export type Open = 'new-tab' | 'inline';

    /** Link text display mode. */
    export type Display = 'raw' | 'trim-http';

    /** Link options for one rendered row cell. */
    export type Props = {
      readonly href?: t.StringUri;
      readonly infer?: boolean;
      readonly open?: Open;
      readonly display?: Display;
      readonly rel?: string;
    };

    /** Link shorthand accepted by a rendered row cell. */
    export type Def = boolean | t.StringUri | Props;

    /** Link configuration for value or per-side key/value cells. */
    export type Href = Def | { readonly k?: Def; readonly v?: Def };
  }

  /** Component default options. */
  export type Defaults = {
    /**
     * Opacity applied to value-side cells (`v`) when `enabled` is false.
     * Key-side styling remains unchanged by default.
     */
    readonly disabledOpacity?: t.Percent;
  };

  /** Compact action button details. */
  export namespace ActionButton {
    /** Props for the compact action button in a KeyValue row value cell. */
    export type Props = {
      label: React.ReactNode;
      enabled?: boolean;
      tooltip?: string;
      'aria-describedby'?: string;
      onClick?: React.MouseEventHandler;
    };
  }

  /**
   * Animate surviving top-level items when you insert, remove or reorder siblings.
   * Give every top-level item a stable, nonblank ID. Missing or duplicate IDs disable
   * projection without replacing other rows. Controlled reorder uses Motion Reorder instead.
   */
  export type Animation = boolean | Animation.Options;

  /** Animation option contracts. */
  export namespace Animation {
    /** Supported projection easing presets. */
    export type Ease = 'linear' | 'easeIn' | 'easeOut' | 'easeInOut';

    /** Component-level animation options. */
    export type Options = {
      /** Master enable flag; `false` disables all KeyValue animation options. */
      readonly enabled?: boolean;
      /** Animate vertical movement unless the user prefers reduced motion. */
      readonly projection?: boolean | Projection;
    };

    /** Direct-child projection animation tuning. */
    export type Projection = {
      /** Projection-local enable flag. */
      readonly enabled?: boolean;
      /** Transition duration in milliseconds. */
      readonly duration?: t.Msecs;
      /** Easing preset for the move. */
      readonly ease?: Ease;
    };
  }

  /**
   * The cursor identifies one item independently of focus and text selection.
   * It does not provide ARIA grid semantics. Hosts own roles and announcements.
   */
  export namespace Cursor {
    /** Resolve items and request moves without changing the supplied model. */
    export type Lib = {
      /** Host-owned keyboard cursor adapters. */
      readonly Keyboard: Keyboard.Lib;
      /** Create a target from an ID path without checking that the item exists. */
      target(path: t.ObjectPath): Target;
      /** True only when both targets exist and have the same path. */
      eql(a?: Target, b?: Target): boolean;
      /** List navigable children of a group, or top-level items if the path is omitted. */
      scope(items: KeyValue.Item[], path?: t.ObjectPath): Scope;
      /** Insert a sibling immediately after the current item. */
      insertAfter: Insert.After;
      /** Set a navigable target, ignore an unknown one, or omit it to clear the cursor. */
      set(model: Model, items: KeyValue.Item[], target?: Target): Model;
      /** Move to the next navigable sibling. Start at the first if none is current. */
      next(model: Model, items: KeyValue.Item[]): Model;
      /** Move to the previous navigable sibling. Start at the last if none is current. */
      previous(model: Model, items: KeyValue.Item[]): Model;
      /** Move to the end of this block, then to the start of the next. */
      nextBlock(model: Model, items: KeyValue.Item[]): Model;
      /** Move to the start of this block, then to the end of the previous one. */
      previousBlock(model: Model, items: KeyValue.Item[]): Model;
      /** Move to the first navigable sibling. */
      first(model: Model, items: KeyValue.Item[]): Model;
      /** Move to the last navigable sibling. */
      last(model: Model, items: KeyValue.Item[]): Model;
      /** Move to the first navigable child of the current group. */
      enter(model: Model, items: KeyValue.Item[]): Model;
      /** Return to the parent group, or clear a top-level target. */
      exit(model: Model): Model;
      /** Return the model resulting from a cursor command. */
      cmd(model: Model, items: KeyValue.Item[], command: Command): Model;
    };

    /**
     * Optional host shortcuts for Option+Enter.
     */
    export namespace Keyboard {
      /** Bind entry and insertion to a table. */
      export type Lib = {
        /** Focus the table from outside it. */
        readonly useEntry: UseEntry;
        /** Request an insertion after the current item. */
        readonly useInsertAfter: UseInsertAfter;
      };

      /**
       * Option+Enter focuses the table and requests its first navigable item if none is current.
       * The shortcut yields to the table and other focused controls.
       *
       * ```tsx
       * const keyboard = KeyValue.Cursor.Keyboard.useEntry({ enabled: hostOwnsEntry, items, cursor });
       * return <div ref={keyboard.ref}><KeyValue.UI items={items} cursor={cursor} /></div>;
       * ```
       */
      export type UseEntry = <T extends HTMLElement = HTMLDivElement>(
        args?: EntryArgs<T>,
      ) => EntryHook<T>;

      /** Use the same items and cursor as `KeyValue.UI`. */
      export type EntryArgs<T extends HTMLElement = HTMLDivElement> = {
        /** Supply an existing host ref or use the one returned by `useEntry`. */
        ref?: React.RefObject<T | null>;
        /** Defaults to true. Enable global entry for only one table at a time. */
        enabled?: boolean;
        items?: KeyValue.Item[];
        cursor?: Pick<Props, 'enabled' | 'entry' | 'model' | 'onChange'>;
      };

      /** Attach `ref` to the element containing the table. */
      export type EntryHook<T extends HTMLElement = HTMLDivElement> = {
        readonly ref: React.RefObject<T | null>;
      };

      /**
       * A fresh Option+Enter on the table itself requests a sibling after the current item.
       * The press that enters the table never inserts. Supply `createItem` and adopt `e.next`
       * in `onChange` to keep the insertion.
       */
      export type UseInsertAfter = <T extends HTMLElement = HTMLDivElement>(
        args?: InsertAfterArgs<T>,
      ) => InsertAfterHook<T>;

      /** Use the same items and cursor as `KeyValue.UI`. */
      export type InsertAfterArgs<T extends HTMLElement = HTMLDivElement> = {
        /** Share the host ref with `useEntry` when using both shortcuts. */
        ref?: React.RefObject<T | null>;
        /** Enable insertion with Option+Enter. Defaults to true. */
        enabled?: boolean;
        items?: readonly KeyValue.Item[];
        cursor?: Pick<Props, 'enabled' | 'model'>;
        /** Return `undefined` from the factory to decline insertion. */
        createItem?: Insert.CreateItem | KeyValue.Item;
        onChange?: (e: Insert.Change) => void;
      };

      /** Attach `ref` to the element containing the table. */
      export type InsertAfterHook<T extends HTMLElement = HTMLDivElement> = {
        readonly ref: React.RefObject<T | null>;
      };
    }

    /**
     * The host controls the current item. With keyboard navigation enabled, `onChange` makes
     * the table a tab stop. Adopt `e.next` in the same update to resume browsing after an
     * arrow from a control. A later update can move the cursor without taking focus.
     * Give each item and enclosing group a stable, nonblank ID unique among siblings.
     *
     * ```tsx
     * const [model, setModel] = React.useState<t.KeyValue.Cursor.Model>({});
     * const items = [{ id: 'name', k: 'Name', v: 'Ada' }];
     * return <KeyValue.UI items={items} cursor={{ model, onChange: (e) => setModel(e.next) }} />;
     * ```
     */
    export type Props = {
      readonly enabled?: boolean;
      readonly model?: Model;
      readonly entry?: Entry;
      readonly navigation?: Navigation;
      /** Visual arrival cue mode. Defaults to `flash`. */
      readonly arrival?: Arrival;
      readonly onChange?: ChangeHandler;
    };

    /**
     * Choose Option-click (default) or click to enter an item. With keyboard navigation enabled,
     * focusing a control also requests its owning item. Set `false` to disable entry and let
     * controls keep focus without synchronizing the cursor.
     */
    export type Entry = false | EntryMode;

    /** Enabled pointer cursor-entry mode. */
    export type EntryMode = 'option-click' | 'click';

    /**
     * Source of a `cursor:entry` request. `focus` leaves focus on the control; `option-enter`
     * requests the first navigable item when none is current.
     */
    export type EntryInput = EntryMode | 'option-enter' | 'focus';

    /**
     * Keyboard navigation (default) or `false` to disable it. With entry enabled and no current
     * item, Enter or ↓ requests the first navigable item and ↑ the last (`cursor:navigation`).
     * PageUp/PageDown navigate blocks separated by standalone horizontal rules.
     * While browsing, Tab starts at the current item or the next stop; Shift+Tab looks before it.
     * On a control, unclaimed Esc can return to the current item and plain ↑/↓ on simple actions
     * can resume browsing at a sibling. Controls keep their own keys.
     */
    export type Navigation = false | NavigationMode;

    /** Enabled cursor-navigation input mode. */
    export type NavigationMode = 'keyboard';

    /** Optional flash on the first local cursor target or a change to a different target. */
    export type Arrival = false | ArrivalMode;

    /** Enabled cursor-arrival visual cue mode. */
    export type ArrivalMode = 'flash';

    /** Keyboard input that maps to a cursor-navigation command. */
    export type NavigationKey =
      | 'ArrowUp'
      | 'ArrowDown'
      | 'PageUp'
      | 'PageDown'
      | 'Home'
      | 'End'
      | 'Enter'
      | 'Escape';

    /** Cursor change emitted by rendered KeyValue cursor inputs. */
    export type Change = EntryChange | NavigationChange;

    /** Cursor change emitted by a cursor-entry input. */
    export type EntryChange = {
      readonly reason: 'cursor:entry';
      readonly entry: EntryInput;
      readonly previous: Model;
      readonly next: Model;
      readonly target: Target;
      readonly command: Command<'cursor:set'>;
    };

    /**
     * `previous` is the host model, even when an arrow starts from a different focused item.
     * In that case `command` uses `cursor:set` so replaying it from `previous` yields `next`.
     */
    export type NavigationChange = {
      readonly reason: 'cursor:navigation';
      readonly navigation: NavigationMode;
      readonly key: NavigationKey;
      readonly previous: Model;
      readonly next: Model;
      readonly command: Command;
    };

    /** Receives controlled KeyValue cursor changes. */
    export type ChangeHandler = (e: Change) => void;

    /** Stable IDs from the outermost group to the item, e.g. `['files', 'document']`. */
    export type Target = { readonly path: t.ObjectPath };

    /** Start with `{}` to leave the cursor unset. */
    export type Model = { readonly current?: Target };

    /** One cursor-addressable item in a resolved cursor scope. */
    export type Item = {
      readonly target: Target;
      readonly id: string;
      readonly item: KeyValue.Item;
      readonly enterable: boolean;
    };

    /** Peer cursor-addressable items at one scope path. */
    export type Scope = {
      readonly path: t.ObjectPath;
      readonly items: readonly Item[];
    };

    /** Pure item-insertion helpers for cursor-addressed KeyValue item trees. */
    export namespace Insert {
      /** Item factory input for insertion at a cursor-addressed sibling scope. */
      export type CreateItemArgs = {
        /** Root item projection before insertion. */
        readonly items: readonly KeyValue.Item[];
        /** Sibling scope that receives the inserted item. */
        readonly siblings: readonly KeyValue.Item[];
        /** Current cursor target that owns the insertion point. */
        readonly current: Target;
        /** Parent scope path that receives the inserted item. */
        readonly scope: t.ObjectPath;
        /** Insertion index within the sibling scope. */
        readonly index: number;
        /** Existing item immediately before the insertion point. */
        readonly after: KeyValue.Item;
      };

      /** Build an item to insert after the current cursor target. */
      export type CreateItem = (e: CreateItemArgs) => KeyValue.Item | undefined;

      /** Input for pure item insertion after a cursor target. */
      export type Args = {
        readonly items: readonly KeyValue.Item[];
        readonly current?: Target;
        readonly createItem: CreateItem | KeyValue.Item;
      };

      /** Item insertion change payload. */
      export type Change = {
        readonly previous: readonly KeyValue.Item[];
        readonly next: KeyValue.Item[];
        readonly current: Target;
        readonly scope: t.ObjectPath;
        readonly index: number;
        readonly item: KeyValue.Item;
      };

      /** Insert an item after the current cursor target in its sibling scope. */
      export type After = (args: Args) => Change | undefined;
    }

    /** Data-only cursor command names. */
    export type CommandName = 'cursor:set' | NavigationCommandName;

    /** Data-only cursor-navigation command names. */
    export type NavigationCommandName =
      | 'cursor:next'
      | 'cursor:previous'
      | 'cursor:next-block'
      | 'cursor:previous-block'
      | 'cursor:first'
      | 'cursor:last'
      | 'cursor:enter'
      | 'cursor:exit';

    /** Data-only cursor command payloads. */
    export type CommandPayload = {
      readonly 'cursor:set': { readonly target?: Target };
      readonly 'cursor:next': Record<string, never>;
      readonly 'cursor:previous': Record<string, never>;
      readonly 'cursor:next-block': Record<string, never>;
      readonly 'cursor:previous-block': Record<string, never>;
      readonly 'cursor:first': Record<string, never>;
      readonly 'cursor:last': Record<string, never>;
      readonly 'cursor:enter': Record<string, never>;
      readonly 'cursor:exit': Record<string, never>;
    };

    /** Data-only cursor command. */
    export type Command<K extends CommandName = CommandName> = {
      readonly [P in K]: {
        readonly name: P;
        readonly payload: CommandPayload[P];
      };
    }[K];
  }

  /**
   * KeyValue-shaped switches for labeled boolean controls.
   */
  export namespace Switches {
    /** Public runtime surface for `KeyValue.Switches`. */
    export type Lib = t.KeyValueSwitches.Lib;

    /** Props for rendering switch rows through `KeyValue.UI`. */
    export type Props = t.KeyValueSwitches.Props;

    /** Ordered switch item input mapped into `KeyValue` items. */
    export type Item = t.KeyValueSwitches.Item;

    /** Ordered switch row input mapped into a `KeyValue` row. */
    export type Row = t.KeyValueSwitches.Row;

    /** Recursive switch item group mapped into a `KeyValue` group. */
    export type Group = t.KeyValueSwitches.Group;

    /** Convert one switch row input into a `KeyValue` row. */
    export type ToItem = t.KeyValueSwitches.ToItem;

    /** Convert switch inputs into `KeyValue` items. */
    export type ToItems = t.KeyValueSwitches.ToItems;

    /** Switch item type guards. */
    export namespace Is {
      /** Public runtime surface for switch item guards. */
      export type Lib = t.KeyValueSwitches.Is.Lib;
    }

    /**
     * Item-local details.
     */
    export namespace Item {
      /** Appearance options forwarded to the rendered switch control. */
      export type SwitchOptions = t.KeyValueSwitches.Item.SwitchOptions;

      /** Switch row toggle intent. */
      export namespace Toggle {
        /** Receive the next switch value and row context. */
        export type Handler = t.KeyValueSwitches.Item.Toggle.Handler;

        /** Context passed to a switch toggle handler. */
        export type Args = t.KeyValueSwitches.Item.Toggle.Args;
      }
    }

    /**
     * Single-item conversion details.
     */
    export namespace ToItem {
      /** Options for converting one switch item. */
      export type Options = t.KeyValueSwitches.ToItem.Options;
    }

    /**
     * Multi-item conversion details.
     */
    export namespace ToItems {
      /** Options shared while converting switch items. */
      export type Options = t.KeyValueSwitches.ToItems.Options;
    }
  }

  /**
   * Set width, margins and padding on the host. Use `layout.rowGap` and `layout.columnGap`
   * inside the table. Style cell controls through their own APIs, not CSS overrides of
   * KeyValue’s grid or focus indicators.
   */
  export type Props = {
    items?: Item[];
    reorder?: Reorder;
    animation?: Animation;
    cursor?: Cursor.Props;

    layout?: Layout;
    size?: Size;
    mono?: boolean;
    truncate?: boolean;
    /** Currently unused; does not control key or value text selection. */
    selectable?: boolean;
    /** Allow or prevent key text selection. Omit to leave selection to the CSS cascade. */
    keySelectable?: boolean;
    enabled?: boolean;
    defaults?: Defaults;

    debug?: boolean;
    theme?: t.CommonTheme;
  };

  /** Component props for a single row within the <KeyValue> component. */
  export type ItemProps = {
    item: Item;
    enabled?: boolean;
    disabledOpacity?: t.Percent;
    keySelectable?: Props['keySelectable'];
    mono?: boolean;
    truncate?: boolean;
    layout?: Layout;
    size?: Size;
    debug?: boolean;
    theme?: t.CommonTheme;
    style?: t.Style.Input;
  };

  /**
   * Drag a direct item or use Option/Alt + ↑/↓ while browsing it. Adopt `onChange`'s `next`
   * as `items` to move it. Only pointer drags emit `onStart` and `onEnd`.
   */
  export type Reorder = {
    readonly enabled?: boolean;
    readonly getItemId?: Reorder.GetItemId;
    readonly onStart?: Reorder.StartHandler;
    readonly onChange?: Reorder.ChangeHandler;
    readonly onEnd?: Reorder.EndHandler;
  };

  /**
   * Reorder callback and identity contracts.
   */
  export namespace Reorder {
    /** Return a unique, stable ID that follows the item, not its position. Defaults to `item.id`. */
    export type GetItemId = (item: Item, index: number) => string | undefined;
    /** Reorder item reference. */
    export type ItemRef = { readonly id: string; readonly item: Item; readonly index: number };
    /** Reorder start event. */
    export type Start = { readonly active: ItemRef; readonly items: readonly Item[] };
    /** Reorder change event. */
    export type Change = { readonly next: Item[] };
    /** Reorder end event. */
    export type End = {
      readonly active: ItemRef;
      readonly items: readonly Item[];
      readonly changed: boolean;
    };
    /** Reorder start callback. */
    export type StartHandler = (e: Start) => void;
    /** Reorder change callback. */
    export type ChangeHandler = (e: Change) => void;
    /** Reorder end callback. */
    export type EndHandler = (e: End) => void;
  }

  /** Layout config for key/value rows. */
  export type Layout = Layout.Spaced | Layout.Table;

  /** KeyValue row layout type family. */
  export namespace Layout {
    /** Spaced layout config for stacked key/value rows. */
    export type Spaced = Common & { kind: 'spaced' };

    /** Table layout config for aligned key/value rows. */
    export type Table = Common & {
      kind: 'table';
      keyMax?: string | t.Pixels;
      keyAlign?: 'left' | 'right';
    };

    /** Common layout options shared by KeyValue row layouts. */
    export type Common = {
      columnGap?: t.Pixels;
      /**
       * Vertical spacing budget between items (default: 4px). Each data row
       * takes half the budget inside each edge; any remainder stays between
       * items. Row `y` spacing is separate.
       */
      rowGap?: t.Pixels;
      align?: 'baseline' | 'start' | 'center' | 'end';
    };
  }

  /** Build `Item[]` rows from a plain object. */
  export type FromObject = (obj?: Record<string, unknown>, options?: FromObject.Options) => Item[];

  /** Plain-object conversion type family. */
  export namespace FromObject {
    /** Options for the `KeyValue.fromObject` method. */
    export type Options = {
      filter?: (key: string, value: unknown) => boolean;
      format?: (value: unknown) => React.ReactNode;
    };
  }
}
