import type React from 'react';
import type { t } from './common.ts';

/**
 * Styled rich-content button with keyboard focus and Enter/Space activation.
 * Retains a div root for rich content; interactive descendants own their input.
 */
export declare namespace Button {
  export type Content = React.JSX.Element | string | number | false;

  /** Component props. */
  export type Props = {
    debug?: boolean;

    children?: Content;
    label?: React.ReactNode | (() => React.ReactNode);
    tooltip?: string;
    /** Use -1 to skip sequential focus without disabling activation. */
    tabIndex?: 0 | -1;
    /** Accessible name for an icon-only action. */
    'aria-label'?: string;
    /** IDs of elements describing the button, separate from its accessible name. */
    'aria-describedby'?: string;

    /** Boolean state: */
    /** Disabled buttons leave the tab order and suppress activation. */
    enabled?: boolean | (() => boolean);
    opacity?: t.Percent | Prop.Callback<t.Percent>;
    /** Inactive buttons leave the tab order and ignore interaction. */
    active?: boolean;
    /** Caller-owned toggle state; omitted for actions, independent of physical press styling. */
    'aria-pressed'?: boolean;
    /** Disclosure state and its associated panel, when used as a disclosure control. */
    'aria-expanded'?: boolean;
    'aria-controls'?: string;
    block?: boolean;
    isOver?: boolean; // force the button into an "is-over" state.
    isDown?: boolean; // force the button into an "is-down" state.

    /** Appearance: */
    theme?: t.CommonTheme;
    /** Label colour. Accent uses theme-aware blue while enabled and active, even at rest. */
    tone?: 'neutral' | 'accent';
    /** Place the shared focus ring around text (default) or the control's outer edge. */
    focusBounds?: 'text' | 'control';
    /** Root styles. A custom `:focus-visible` rule replaces the built-in keyboard indicator. */
    style?: t.Style.Input;
    margin?: t.CssEdges.Input;
    padding?: t.CssEdges.Input;
    minWidth?: number;
    maxWidth?: number;
    userSelect?: boolean;
    pressedOffset?: [number, number];
    disabledOpacity?: t.Percent;

    /** Subscribe to signals that cause the button to redraw. */
    subscribe?: () => void;

    /** Events: */
    /** Primary mouse/touch release, or a click event for keyboard/assistive activation. */
    onClick?: React.MouseEventHandler;
    onMouseDown?: React.MouseEventHandler;
    onMouseUp?: React.MouseEventHandler;
    onMouseEnter?: React.MouseEventHandler;
    onMouseLeave?: React.MouseEventHandler;
    onDoubleClick?: React.MouseEventHandler;
    onMouse?: Mouse.Handler;
  };

  /**
   * Dynamic prop callback details.
   */
  export namespace Prop {
    /** Callback used by a button to dynamically evaluate a prop value on redraw. */
    export type Callback<T> = (e: CallbackArgs) => T;
    /** Callback arguments. */
    export type CallbackArgs = { readonly is: Flags };
  }

  /** State flags representing the button interaction state. */
  export type Flags = {
    readonly enabled: boolean;
    readonly disabled: boolean;
    readonly over: boolean;
    readonly down: boolean;
  };

  /**
   * Mouse event rollup details.
   */
  export namespace Mouse {
    /** Handler for general mouse button event rollup. */
    export type Handler = (e: Args) => void;

    /** Mouse button event rollup. */
    export type Args = {
      readonly action: 'MouseEnter' | 'MouseLeave' | 'MouseDown' | 'MouseUp';
      readonly synthetic: React.MouseEvent;
      readonly modifiers: t.Keyboard.Modifier.Flags;
      readonly is: Flags;
      /** Prevent propagation/default and cancel activation for this press. */
      cancel(): void;
    };
  }
}
