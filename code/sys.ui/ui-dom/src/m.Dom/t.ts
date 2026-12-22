import type { t } from './common.ts';

/**
 * Focus, event targets and user interaction in the browser DOM.
 */
export declare namespace Dom {
  /** Public API of `Dom` from `@sys/ui-dom`. */
  export type Lib = {
    /** Match an event to a component or element. */
    readonly Event: Event.Lib;

    /** Find interactive elements at or above an event target. */
    readonly Interactive: Interactive.Lib;

    /** Check whether this window has received a click, keydown or touchstart event. */
    readonly UserHas: t.UserHas.Lib;

    /**
     * Read `activeElement` from the document or shadow root containing `element`.
     * The result can be outside `element`. For focus inside a nested shadow tree,
     * the root reports the host. Returns `null` for other roots or no active element.
     */
    activeElement(element: Element): Element | null;
  };

  /**
   * Interactive elements are identified by markup, not by whether they can take focus.
   */
  export namespace Interactive {
    /** Find the nearest interactive element or test for a match. */
    export type Lib = {
      /** Return the first match up the `parentElement` chain, including the target itself. */
      closest(target: EventTarget | null | undefined, options?: Options): Element | undefined;

      /** Check whether a target is on or inside an interactive element. */
      readonly Is: Is.Lib;
    };

    /** Options shared by `closest`, `Is.at` and `Is.within`. */
    export type Options = {
      /** Skip only this element, not its descendants or ancestors. */
      readonly ignore?: Element | null;
    };

    /**
     * Interactive target predicates.
     */
    export namespace Is {
      /** Test the result of `closest` with or without a boundary. */
      export type Lib = {
        /** True if the target is an interactive element or lies inside one. */
        at(target: EventTarget | null | undefined, options?: Options): boolean;

        /** True if the nearest match is the boundary itself or one of its descendants. */
        within(
          target: EventTarget | null | undefined,
          boundary: Element,
          options?: Options,
        ): boolean;
      };
    }
  }

  /**
   * Event containment in the DOM tree.
   */
  export namespace Event {
    /** Match the event target or an ancestor. */
    export type Lib = {
      /**
       * Test the target and its parents for an exact `data-component` value or filter match.
       * Requires an `Element` target. A null target returns `false`.
       */
      isWithin(event: globalThis.Event, match: Component.DataAttribute | Walk.Filter): boolean;
    };
  }

  /**
   * Component identity in the DOM.
   */
  export namespace Component {
    /** The exact `data-component` value, not a CSS selector. */
    export type DataAttribute = string;
  }

  /**
   * Custom matching for `Dom.Event.isWithin`.
   */
  export namespace Walk {
    /** Return `true` to stop at the first match. */
    export type Filter = (e: Args) => boolean;

    /** The element currently being tested. */
    export type Args = { readonly element: Element };
  }
}
