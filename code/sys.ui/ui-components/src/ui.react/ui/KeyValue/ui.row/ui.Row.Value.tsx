import type React from 'react';
import { Buttons, Color, css, D, DataAttr, Is, Style, type t } from '../common.ts';
import { Cell, type CellProps } from '../ui/ui.Cell.tsx';

type Props = Omit<CellProps, 'role'> & {
  copy?: t.KeyValue.Item.Copy;
  slotStyle?: t.Style.Input;
};

const targetSize = 24;
const valueGap = 1;
const glyphSize = { xs: 12, sm: 14, md: 16 } as const;

/** Keep the same grid cell and value subtree, whether or not Copy is present. */
export const RowValue: React.FC<Props> = ({ copy, slotStyle, ...cell }) => {
  const { children, enabled, size, theme, truncate } = cell;
  const wrapsText = truncate === false && (Is.string(children) || Is.number(children));
  const valueStyle: t.Style.Input = [
    cell.style,
    copy && {
      boxSizing: 'border-box',
      paddingInlineEnd: `min(${targetSize + valueGap}px, 100%)`,
      overflowWrap: wrapsText ? 'anywhere' : undefined,
    },
  ];
  const elCopy = copy && (
    <CopySlot copy={copy} enabled={enabled} theme={theme} size={size} style={slotStyle} />
  );

  return (
    <>
      <Cell {...cell} role='val' style={valueStyle} />
      {elCopy}
    </>
  );
};

type CopySlotProps = Pick<CellProps, 'enabled' | 'theme' | 'size' | 'style'> & {
  copy: t.KeyValue.Item.Copy;
};

function CopySlot({ copy, enabled, theme, size = D.size, style }: CopySlotProps) {
  const styles = {
    slot: css({
      // Share the value's grid area, but use the row's height without contributing to it.
      gridArea: '1 / 2',
      alignSelf: 'stretch',
      contain: 'size',
      display: 'grid',
      gridTemplate: 'minmax(0, 1fr) / minmax(0, 1fr)',
      alignItems: 'center',
      justifyItems: 'end',
      opacity: 0,
      pointerEvents: 'none',
    }, style),
    button: css({
      display: 'grid',
      inlineSize: `min(100%, ${targetSize}px)`,
      placeItems: 'center',
      alignContent: 'center',
      blockSize: `min(100%, ${targetSize}px)`,
      pointerEvents: 'auto',
      overflow: 'hidden',
      '--sys-button-focus-offset': '-2px',
      '--sys-button-focus-rest': Color.BLUE,
    }),
  };
  registerReveal();

  const settled = copy.status && copy.status.kind !== 'idle';
  return (
    <div
      className={styles.slot.class}
      {...{ [DataAttr.copySlot]: settled ? 'settled' : '' }}
      ref={isolateDrag}
    >
      <Buttons.Copy.UI
        {...copy}
        enabled={enabled}
        theme={theme}
        size={glyphSize[size]}
        style={styles.button}
      />
    </div>
  );
}

function registerReveal() {
  const slot = `[${DataAttr.copySlot}]`;
  const row = `[${DataAttr.copyRow}]`;
  const sheet = Style.Dom.stylesheet();
  // A direct path keeps a parent row's hover/current state out of nested KeyValues.
  sheet.rule(`${row}:is(:hover, [${DataAttr.current}]) > div > ${slot}`, { opacity: 1 });
  sheet.rule(`${slot}:focus-within, ${slot}[${DataAttr.copySlot}="settled"]`, { opacity: 1 });
  sheet.rule(slot, { opacity: 1 }, { context: '@media (hover: none), (any-pointer: coarse)' });
}

function isolateDrag(el: HTMLDivElement | null) {
  if (!el) return;
  // Motion listens natively on the item. Stop before the event reaches that listener,
  // without canceling focus or the mouse/touch events handled by Button.
  const stop = (e: PointerEvent) => e.stopPropagation();
  el.addEventListener('pointerdown', stop);
  return () => el.removeEventListener('pointerdown', stop);
}
