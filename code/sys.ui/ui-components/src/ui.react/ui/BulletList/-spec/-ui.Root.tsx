import { BulletList } from '../mod.ts';
import { Color, css, Signal, Str, type t } from './common.ts';

/** Render the specimen; harness registration owns redraw subscriptions. */
export function Root(props: { debug: t.DebugSignals }) {
  const p = props.debug.props;
  const v = Signal.toObject(p);
  const styles = {
    base: css({ fontSize: v.fontSize }),
    customContent: css({ backgroundColor: Color.ruby(0.3), textAlign: 'center' }),
  };

  const halo = v.halo && { mode: v.halo };
  const samples: Record<typeof v.sample, readonly t.BulletList.Item[]> = {
    standard: [
      { id: 'localhost' },
      { id: 'production', halo },
      { id: 'foobar' },
      {
        kind: 'content',
        key: 'dummy-content',
        render() {
          const cn = styles.customContent.class;
          return <div className={cn}>dummy content row</div>;
        },
      },
      { id: 'long', label: Str.Lorem.words(10) },
      { id: 'disabled', enabled: false },
    ],
    markdown: [
      { id: 'formatted', label: 'Run **build** with *production* settings and `--release`.' },
      { id: 'code', label: '`deno task build`' },
      { id: 'unsupported', label: 'Save [**help**](/-sample/help)' },
      { id: 'literal', label: <span>{'Keep **literal** `notation`'}</span> },
      { id: 'disabled', label: 'Disabled **action** with `--offline`', enabled: false },
    ],
    stress: [
      { id: 'short', label: 'Short' },
      { id: 'wrapped', label: 'A longer label that wraps beside its short neighbor', halo },
      { id: 'token', label: 'LongUnbrokenToken'.repeat(6) },
      { id: 'code', label: '`/-sample/long-directory-name/example.bundle.js.map`' },
      {
        id: 'break',
        label: (
          <>
            First line<br />Second line<br />Third line
          </>
        ),
      },
      {
        id: 'rich',
        label: (
          <>
            An <em>emphasized</em> and <strong>strong</strong> label
          </>
        ),
      },
      {
        kind: 'content',
        key: 'help',
        render() {
          const cn = styles.customContent.class;
          return <div className={cn}>content cell, outside the buttons</div>;
        },
      },
      {
        id: 'disabled',
        label: 'Disabled wrapped label for first-line marker alignment in a narrow column',
        enabled: false,
      },
    ],
    empty: [],
  };

  return (
    <div dir={v.rtl ? 'rtl' : 'ltr'} className={styles.base.class}>
      <BulletList.UI
        debug={v.debug}
        theme={v.theme}
        selected={v.selected ?? []}
        columns={v.columns}
        size={v.size}
        itemPadding={[3, 5]}
        items={samples[v.sample]}
        onActivate={(e) => {
          if (v.multiple || e.is.command) {
            p.selected.value = BulletList.toggle(p.selected.value, e.id);
            return;
          }
          p.selected.value = e.id;
        }}
      />
    </div>
  );
}
