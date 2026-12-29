import {
  Buttons,
  Color,
  css,
  D,
  DataAttr,
  keyValueRootSelector,
  Style,
  type t,
} from '../common.ts';

type Props = Pick<t.KeyValue.ItemProps, 'enabled' | 'theme' | 'size'> & {
  copy: t.KeyValue.Item.Copy;
};

/** The entire gutter touches the row, so crossing its edge keeps the row hovered. */
export function RowCopy({ copy, enabled, theme, size = D.size }: Props) {
  const styles = {
    // Adding an absolute child directly to a WebKit subgrid can detach its columns.
    anchor: css({ gridArea: '1 / 2', Size: 0 }),
    // Reveal the painted box. Fading the zero-size anchor can leave stale pixels on blur.
    gutter: css({
      position: 'absolute',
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
  registerReveal();

  const settled = copy.status && copy.status.kind !== 'idle';
  return (
    <div className={styles.anchor.class}>
      <div className={styles.gutter.class} {...{ [DataAttr.copySlot]: settled ? 'settled' : '' }}>
        <Buttons.Copy.UI
          aria-label={copy.label}
          onCopy={copy.onCopy}
          status={copy.status}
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

function registerReveal() {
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
