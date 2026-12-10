import type { t } from './common.ts';

/**
 * A semantic list of actions or caller-controlled choices.
 */
export declare namespace BulletList {
  /** Public renderer and pure caller-owned selection helper. */
  export type Lib = {
    readonly UI: <Id extends string = string>(props: Props<Id>) => t.ReactNode;
    readonly toggle: Toggle;
  };

  /** Host-relative text and marker sizes; md retains the host's text size. */
  export type Size = 'xs' | 'sm' | 'md';

  /** A controlled choice or set; undefined omits selection semantics, while [] selects nothing. */
  export type Selected<Id extends string = string> = Id | readonly Id[];

  /** Return the caller's selection with the given id toggled. */
  export type Toggle = <Id extends string = string>(
    selected: Selected<Id> | undefined,
    id: Id,
  ) => readonly Id[];

  /** One grid cell; actionable IDs and content keys must be unique and stable across the list. */
  export type Item<Id extends string = string> = Item.Action<Id> | Item.Content;

  /** List props; activation never changes selection without a caller update. */
  export type Props<Id extends string = string> = {
    items: readonly Item<Id>[];
    /**
     * Omitted/undefined: command markers use a subtle fill, without pressed state.
     * Defined (including []): choice markers and aria-pressed reflect caller selection.
     */
    selected?: Selected<Id>;
    /** Default md; xs/sm are opt-in dense presentations, not minimum target-size guarantees. */
    size?: Size;
    /** Action-button padding; omitted keeps Button defaults. Content cells are unchanged. */
    itemPadding?: t.Button.Props['padding'];
    /** Bullet appearance overrides. */
    bullet?: Pick<t.Bullet.Dot.Props, 'borderOpacity'>;
    /**
     * Equal-width, row-major columns (default 1); no automatic collapse.
     * Finite values are floored and clamped to 1..cell count (1 when empty).
     * Non-finite values fall back to 1.
     * Plain Up/Down move focus through enabled actions in column order. At either end
     * they keep focus in place without cycling or scrolling.
     * Left/Right move to the adjacent visual column, at the same row or nearest enabled
     * action above it. Arrows do not change selection, activation, or Tab order.
     */
    columns?: number;
    debug?: boolean;
    theme?: t.CommonTheme;
    /** Root styles; an explicit fontSize overrides the named size. */
    style?: t.Style.Input;
    onActivate?: Activate.Handler<NoInfer<Id>>;
  };

  /**
   * Action and content cells.
   */
  export namespace Item {
    /** Non-interactive label; missing/null uses a literal id. Callers supply a non-empty name. */
    export type Action<Id extends string = string> = {
      kind?: 'item';
      id: Id;
      /**
       * Strings use Text.Label for one CommonMark paragraph: strong, emphasis and Chip-backed code.
       * Escapes/entities affect displayed text. Unsupported inline spans stay literal;
       * other document shapes render wholly literal.
       * Other nodes pass through unchanged and must be non-interactive.
       * For literal notation use ``<span>{'**literal** `code`'}</span>``.
       */
      label?: t.ReactNode;
      enabled?: boolean;
      /**
       * Decorative overlay, independent of selection. It does not reserve space. Use `itemPadding`
       * to clear focus outlines as needed, and leave room for the paint at the chosen text size.
       */
      halo?: Pick<t.Bullet.Halo.Props, 'mode' | 'trackColor'>;
    };
    /** Content outside a row button; descendants retain their own interaction. */
    export type Content = {
      kind: 'content';
      key: string;
      render: () => t.ReactNode;
    };
  }

  /**
   * Activation intent, independent of caller selection policy.
   */
  export namespace Activate {
    /** Primary release or keyboard/assistive activation, delegated to Button. */
    export type Handler<Id extends string = string> = (e: Args<Id>) => void;
    /** Delivered activation modifiers; Button's generated keyboard click does not retain key flags. */
    export type Args<Id extends string = string> = {
      readonly id: Id;
      readonly modifiers: t.Keyboard.Modifier.Flags;
      readonly is: { readonly command: boolean; readonly modified: boolean };
    };
  }
}
