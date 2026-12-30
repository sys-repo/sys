import { useImperativeHandle } from 'react';
import {
  Buttons,
  Color,
  css,
  D,
  DataAttr,
  Dom,
  keyValueRootSelector,
  Schedule,
  Style,
  type t,
} from '../common.ts';
import type { CurrentCopy } from '../m.Cursor/u/u.copy.ts';

type Props = Pick<t.KeyValue.ItemProps, 'enabled' | 'theme' | 'size'> & {
  copy: t.KeyValue.Item.Copy;
  currentCopy?: CurrentCopy;
};

/** The row button and keyboard shortcut share one Copy attempt and its feedback. */
export function RowCopy({ copy, currentCopy, enabled, theme, size = D.size }: Props) {
  const { activate, status } = Buttons.Copy.useAction(copy.write);
  useImperativeHandle(currentCopy, () => activate, [activate]);

  const styles = {
    // Adding an absolute child directly to a WebKit subgrid can detach its columns.
    anchor: css({ gridArea: '1 / 2', Size: 0 }),
    // Reveal the painted box. Fading the zero-size anchor can leave stale pixels on blur.
    gutter: css({
      position: 'absolute',
      // Leave no gap where the pointer could lose row hover on its way to Copy.
      insetInlineStart: '100%',
      insetBlock: 0,
      inlineSize: `${D.copy.gutter}px`,
      opacity: 0,
      // Bound hit testing as well as paint at fractional link and row edges in WebKit.
      clipPath: 'inset(0)',
    }),
    button: css({
      position: 'absolute',
      inset: 0,
      display: 'grid',
      lineHeight: 0,
      placeItems: 'center',
      alignContent: 'center',
      '--sys-button-focus-offset': '-2px',
      '--sys-button-focus-rest': Color.BLUE,
    }),
  };
  registerCopyReveal();

  const settled = status.kind !== 'idle';
  return (
    <div ref={recoverFocusOnRemoval} className={styles.anchor.class}>
      <div className={styles.gutter.class} {...{ [DataAttr.copySlot]: settled ? 'settled' : '' }}>
        <Buttons.Copy.UI
          aria-label={copy.label}
          onCopy={activate}
          status={status}
          tabIndex={-1}
          enabled={enabled}
          theme={theme}
          size={D.copy.glyphSize[size]}
          style={styles.button}
        />
      </div>
    </div>
  );
}

/**
 * Helpers:
 */

/** Return focus to the table if removing Copy leaves focus nowhere else. */
function recoverFocusOnRemoval(anchor: HTMLDivElement) {
  return () => {
    const active = Dom.activeElement(anchor);
    if (!active || !anchor.contains(active)) return;
    const root = anchor.closest<HTMLElement>(keyValueRootSelector);
    // Let the host move focus before deciding whether the table needs it back.
    Schedule.micro(() => {
      if (active.isConnected || !root?.isConnected || !root.hasAttribute(DataAttr.root)) return;
      const { activeElement, body } = root.ownerDocument;
      if (!activeElement || activeElement === body) root.focus({ preventScroll: true });
    });
  };
}

function registerCopyReveal() {
  const slot = `[${DataAttr.copySlot}]`;
  const gutter = `> * > ${slot}`;
  const row = `[${DataAttr.copyRow}]`;
  const sheet = Style.Dom.stylesheet();
  // Inherit through groups, but never from a focused table into a nested KeyValue.
  const current = '--sys-keyvalue-current-copy';
  sheet.rule(keyValueRootSelector, { [current]: '0' });
  // Pointer focus can outlive a drag. Only keyboard focus reveals an unhovered row.
  sheet.rule(`[${DataAttr.root}]:focus-visible:not(:hover)`, { [current]: '1' });
  sheet.rule(`[${DataAttr.current}] ${gutter}`, { opacity: `var(${current})` });
  sheet.rule(`${row}:hover ${gutter}`, { opacity: 1 });
  sheet.rule(`${slot}:has(:focus-visible), ${row} > * > [${DataAttr.copySlot}="settled"]`, {
    opacity: 1,
  });
  sheet.rule(`${row} ${gutter}`, { opacity: 1 }, {
    context: '@media (hover: none), (any-pointer: coarse)',
  });
}
