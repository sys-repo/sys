import React from 'react';
import { A, Color, css, D, DataAttr, Is, type t } from '../common.ts';
import { isAnchorElement, resolveHref, toDisplayLabel, toEllipsis, toFont } from '../u/mod.ts';

type Base = Pick<t.KeyValue.Props, 'theme' | 'debug' | 'mono' | 'truncate' | 'size' | 'enabled'>;

export type CellCursor = { readonly current?: boolean; readonly fill?: t.Color.Rgba };
type CellProps = Base & {
  style?: t.Style.Input;
  disabledOpacity?: t.Percent;
  layout: t.KeyValue.Layout;
  children: React.ReactNode;
  role: 'key' | 'val';
  href?: t.KeyValue.Item.Row['href'];
  opacity?: t.Percent; // Final computed opacity for this cell (including any row-level logic).
  userSelect?: t.Style.Props['userSelect'];
  selectable?: boolean;
  cursor?: CellCursor;
};

/**
 * Component:
 */
export const Cell: React.FC<CellProps> = (props) => {
  const { debug = false, role, mono = D.mono, truncate, size = D.size, layout, opacity } = props;
  const isKey = role === 'key';
  const isValue = role === 'val';
  const enabled = props.enabled ?? D.enabled;
  const disabledOpacity = props.disabledOpacity ?? D.defaults.disabledOpacity;
  const side = isKey ? 'k' : 'v';
  const isSpaced = layout.kind === 'spaced';

  const isTextChild = Is.string(props.children) || Is.number(props.children);
  const truncateText = truncate === true && isTextChild;
  const isAnchorChild = isAnchorElement(props.children);
  const link = !isAnchorChild
    ? resolveHref({ href: props.href, side, children: props.children })
    : undefined;
  const child = !enabled && isAnchorChild ? toDisabledAnchor(props.children) : props.children;
  const truncatePlainText = truncateText && !link;
  const wrapValue = isValue && isTextChild && truncate === false;
  const overflowHint = useOverflowHint(truncatePlainText ? String(props.children) : undefined);

  /**
   * Render:
   */
  const theme = Color.theme(props.theme);
  const { fontSize, fontFamily } = toFont({ size, mono });
  const compactMono = isValue && isTextChild && mono && size !== 'xs';
  const effectiveOpacity = !enabled && isValue ? (opacity ?? 1) * disabledOpacity : (opacity ?? 1);
  const { cursorFill, attrs } = toCellInteraction(props);

  const styles = {
    base: css({
      backgroundColor: cursorFill ?? Color.ruby(debug),
      color: theme.fg,
      minWidth: 0,
      fontSize: compactMono ? fontSize - 1 : fontSize,
      fontFamily,
      opacity: effectiveOpacity,
      userSelect: props.userSelect,
      transition: 'opacity 120ms ease',
      // Generated links truncate themselves so the cell does not clip their focus outline.
      ...(truncatePlainText || wrapValue ? toEllipsis(truncate) : {}),

      // In spaced layout, use an inner grid so
      // JSX <element>'s right-align consistently.
      ...(isSpaced && !isTextChild
        ? {
          display: 'grid',
          width: '100%',
          alignItems: 'center',
          justifyItems: isKey ? 'start' : 'end',
        }
        : {}),
    }),
    asKey: css({ fontFamily: 'sans-serif' }),
  };

  const className = css(styles.base, isKey && styles.asKey, props.style).class;
  const label = toDisplayLabel(link, child);
  let content = label;
  if (link) {
    content = (
      <A
        theme={theme.name}
        href={link.href}
        enabled={enabled}
        disabledOpacity={false}
        target={link.target}
        rel={link.rel}
        truncate={truncateText}
        style={truncateText ? { maxWidth: '100%', verticalAlign: 'top' } : undefined}
      >
        {label}
      </A>
    );
  }

  return (
    <div className={className} {...attrs} {...overflowHint}>
      {content}
    </div>
  );
};

/**
 * Helpers:
 */

/** Keep the reorder marker in sync with the cell's native selection policy. */
function toCellInteraction({ role, selectable, userSelect, cursor }: CellProps) {
  const cursorFill = cursor?.current ? (cursor.fill ?? Color.ruby(0.2)) : undefined;
  const keySelection = Is.bool(selectable) ? (selectable ? 'text' : 'none') : undefined;
  const policy = role === 'val' ? userSelect : keySelection;
  const nativeSelection = policy === 'text' || policy === 'all';
  const selection = nativeSelection ? policy : keySelection;

  // React serializes the prefixed property needed for native selection in WebKit.
  const style = cursorFill || selection
    ? css({ backgroundColor: cursorFill, userSelect: selection, WebkitUserSelect: selection }).style
    : undefined;
  const attrs = {
    [DataAttr.selectableCell]: nativeSelection ? role : undefined,
    [DataAttr.cellCurrent]: cursor?.current ? 'true' : undefined,
    style,
  };
  return { cursorFill, attrs };
}

/** Install a native title for clipped text without taking ownership of an existing title. */
function useOverflowHint(text: string | undefined) {
  type Hint = { readonly el: HTMLDivElement; readonly text: string };
  const installed = React.useRef<Hint | undefined>(undefined);
  const clear = React.useCallback((el: HTMLDivElement) => {
    const hint = installed.current;
    if (hint?.el !== el) return;
    installed.current = undefined;
    if (el.getAttribute('title') === hint.text) el.removeAttribute('title');
  }, []);

  // A new text value detaches the old ref even when React keeps the same cell node.
  const ref = React.useCallback((el: HTMLDivElement | null) => {
    if (!el || text === undefined) return;
    return () => clear(el);
  }, [clear, text]);

  if (text === undefined) return;
  return {
    ref,
    onPointerEnter({ currentTarget: el, pointerType }: React.PointerEvent<HTMLDivElement>) {
      if (pointerType === 'touch') return;
      clear(el);
      if (el.hasAttribute('title') || el.scrollWidth <= el.clientWidth) return;
      el.title = text;
      installed.current = { el, text };
    },
    onPointerLeave: ({ currentTarget }: React.PointerEvent<HTMLDivElement>) => clear(currentTarget),
  };
}

function toDisabledAnchor(node: React.ReactNode): React.ReactNode {
  if (!React.isValidElement(node) || node.type !== 'a') return node;
  const anchor = node as React.ReactElement<React.AnchorHTMLAttributes<HTMLAnchorElement>>;
  const props = anchor.props;
  return React.cloneElement(anchor, {
    href: undefined,
    target: undefined,
    rel: undefined,
    tabIndex: -1,
    'aria-disabled': true,
    onClick: (e: React.MouseEvent<HTMLAnchorElement>) => {
      e.preventDefault();
      e.stopPropagation();
    },
    onKeyDown: (e: React.KeyboardEvent<HTMLAnchorElement>) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
      }
    },
    style: props.style,
  });
}
