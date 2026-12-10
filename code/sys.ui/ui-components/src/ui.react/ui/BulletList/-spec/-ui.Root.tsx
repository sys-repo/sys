import { BulletList } from '../mod.ts';
import { Color, css, Signal, Str, type t } from './common.ts';

/** Render the specimen; harness registration owns redraw subscriptions. */
export function Root(props: { debug: t.DebugSignals }) {
  const p = props.debug.props;
  const v = Signal.toObject(p);
  const scroll = v.sample === 'scroll';
  const styles = {
    base: css({ fontSize: v.fontSize }),
    contentBox: css({ backgroundColor: Color.ruby(0.3), textAlign: 'center' }),
    customText: css({ fontSize: 10, fontStyle: 'italic', opacity: 0.8 }),
    scrollHost: css({ maxHeight: 144, overflowY: 'auto', padding: 6 }),
    spacer: css({ minHeight: 320 }),
  };

  const customBox = css(styles.contentBox, {
    minHeight: '1lh',
    display: 'grid',
    placeItems: 'center',
  });
  const customContent = (
    <div className={customBox.class}>
      <span className={styles.customText.class}>
        <span aria-hidden='true'>🐷</span> custom content
      </span>
    </div>
  );
  const halo = v.halo && { mode: v.halo };
  const samples: Record<typeof v.sample, readonly t.BulletList.Item[]> = {
    standard: [
      { id: 'localhost' },
      { id: 'production', label: customContent, halo },
      { id: 'foobar' },
      { kind: 'content', key: 'custom-content', render: () => customContent },
      { id: 'long', label: Str.Lorem.words(10) },
      { id: 'disabled', enabled: false },
    ],
    numbered: Array.from({ length: 11 }, (_, index) => ({ id: `item-${index + 1}` })),
    markdown: [
      { id: 'formatted', label: 'Run **build** with *production* settings and `--release`.' },
      { id: 'code', label: '`deno task build`' },
      { id: 'unsupported', label: 'Save [**help**](/-sample/help)' },
      { id: 'literal', label: <span>Keep **literal** `notation`</span> },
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
          const cn = styles.contentBox.class;
          return <div className={cn}>content cell, outside the buttons</div>;
        },
      },
      {
        id: 'disabled',
        label: 'Disabled wrapped label for first-line marker alignment in a narrow column',
        enabled: false,
      },
    ],
    scroll: [
      { id: 'localhost', label: 'Action A' },
      { kind: 'content', key: 'between', render: () => <div className={styles.spacer.class} /> },
      { id: 'production', label: 'Action B' },
      { kind: 'content', key: 'after', render: () => <div className={styles.spacer.class} /> },
    ],
    empty: [],
  };

  return (
    <div
      dir={v.rtl ? 'rtl' : 'ltr'}
      className={css(styles.base, scroll && styles.scrollHost).class}
    >
      <BulletList.UI
        debug={v.debug}
        theme={v.theme}
        selected={v.selected ?? []}
        columns={scroll ? 1 : v.columns}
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
