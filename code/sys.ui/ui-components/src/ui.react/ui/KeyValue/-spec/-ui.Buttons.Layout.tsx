import type React from 'react';
import type { DebugSignals } from './-SPEC.Debug.tsx';
import { Color, css, D, Dev, Signal, type t } from './common.ts';

type L = t.KeyValue.Layout;
type LT = t.KeyValue.Layout.Table;
type SelectedLayout = DebugSignals['props']['layoutSpaced' | 'layoutTable'];

export type LayoutButtonsProps = {
  debug: DebugSignals;
  theme?: t.CommonTheme;
  fixedRowGap?: boolean;
  style?: t.Style.Input;
};

/** Show the controls for the selected layout. */
export const LayoutButtons: React.FC<LayoutButtonsProps> = (props) => {
  const { debug, fixedRowGap, style } = props;
  const { layout, layoutSpaced, layoutTable } = debug.props;
  const kind = layout.value;
  const layouts = {
    spaced: { controls: layoutSpaced, defaults: D.layout.spaced },
    table: { controls: layoutTable, defaults: D.layout.table },
  };
  const selection = kind && layouts[kind];

  const theme = Color.theme(props.theme);
  const styles = {
    base: css({ color: theme.fg }),
    body: css({ marginLeft: 44 }),
  };

  const elTable = kind === 'table' && (
    <>
      <Dev.Button
        block
        label={() => `.keyMax: ${layoutTable.keyMax.value}`}
        onClick={() => {
          Signal.cycle<LT['keyMax']>(layoutTable.keyMax, [D.layout.table.keyMax, 60, '5ch']);
        }}
      />
      <Dev.Button
        block
        label={() => `.keyAlign: ${layoutTable.keyAlign.value}`}
        onClick={() => {
          Signal.cycle<LT['keyAlign']>(layoutTable.keyAlign, ['left', 'right']);
        }}
      />
    </>
  );

  return (
    <div className={css(styles.base, style).class}>
      <Dev.Button
        block
        label={() => {
          const kind = layout.value;
          return `layout.kind: ${kind ? `"${kind}"` : '(undefined)'}`;
        }}
        onClick={() => Signal.cycle(layout, ['spaced', 'table'])}
      />
      <div className={styles.body.class}>
        {selection && <CommonLayoutButtons {...selection} fixedRowGap={fixedRowGap} />}
        {elTable}
      </div>
    </div>
  );
};

type CommonLayoutProps = {
  controls: SelectedLayout;
  defaults: L;
  fixedRowGap?: boolean;
};

function CommonLayoutButtons({ controls, defaults, fixedRowGap }: CommonLayoutProps) {
  const { columnGap, rowGap, align } = controls;
  return (
    <>
      <Dev.Button
        block
        label={() => `.columnGap: ${columnGap.value}`}
        onClick={() => Signal.cycle<L['columnGap']>(columnGap, [0, 4, 8, 16, 22, 36])}
      />
      {!fixedRowGap && (
        <Dev.Button
          block
          label={() => `.rowGap: ${rowGap.value}`}
          onClick={() => Signal.cycle<L['rowGap']>(rowGap, [0, defaults.rowGap, 6, 10])}
        />
      )}
      <Dev.Button
        block
        label={() => `.align: ${align.value}`}
        onClick={() => Signal.cycle<L['align']>(align, [defaults.align, 'start', 'center', 'end'])}
      />
    </>
  );
}
