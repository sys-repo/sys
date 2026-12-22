import { useState } from 'react';
import { KeyValue } from '../mod.ts';
import { A, Bullet, Chip, Color, css, FocusStyle, Is, Keyboard, Str, type t } from './common.ts';

export type SampleKind =
  | 'comprehensive'
  | 'shared-cursor'
  | 'cursor-alignment'
  | 'row-dividers'
  | 'row-copy'
  | 'simple'
  | 'action-buttons'
  | 'opacity'
  | 'links'
  | 'recursive'
  | 'reorder';

const mono = true;
const charlie = 'links:charlie';
const Styles = {
  nestedKey: css({ marginLeft: 20 }),
  actions: css({ display: 'inline-flex', alignItems: 'center', gap: 8 }),
} as const;

/**
 * Sample data-sets.
 */
export const SAMPLE = {
  cursor(sample?: SampleKind): t.KeyValue.Cursor.Model {
    return sample === 'links' ? { current: KeyValue.Cursor.target([charlie]) } : {};
  },

  items(sample?: SampleKind): t.KeyValue.Item[] | undefined {
    if (sample === 'comprehensive') return withSampleIds(sample, comprehensive());
    if (sample === 'simple') return withSampleIds(sample, simple());
    if (sample === 'cursor-alignment') return withSampleIds(sample, cursorAlignment());
    if (sample === 'row-dividers') return withSampleIds(sample, rowDividers());
    if (sample === 'action-buttons') return withSampleIds(sample, actionButtons());
    if (sample === 'opacity') return withSampleIds(sample, opacity());
    if (sample === 'links') return withSampleIds(sample, links());
    if (sample === 'recursive') return withSampleIds(sample, recursive());
    if (sample === 'reorder') return withSampleIds(sample, reorder());
    return undefined;
  },
} as const;

/** Apply deterministic sample IDs so the reorder prop behaves uniformly in specs. */
function withSampleIds(sample: SampleKind, items: t.KeyValue.Item[]) {
  return items.map((item, index) => ({ ...item, id: item.id ?? `${sample}:${index}` }));
}

const dividerSample = {
  upper: 'row-dividers:truncate',
  lower: 'row-dividers:columns.gap',
  ink: { opacity: 0.18, dash: [3, 2] },
} as const;

/** Move only the dashed rule's declaration, leaving the sample's row IDs intact. */
export function swapDividerOwner(items: t.KeyValue.Item[]) {
  const { upper, lower, ink } = dividerSample;
  const index = items.findIndex((item) => item.id === upper);
  if (index < 0 || items[index + 1]?.id !== lower) return items;
  const rows = items.slice(index, index + 2);
  const marked = rows[0].kind === undefined && rows[0].divider !== undefined ? lower : upper;
  return items.map((item) => {
    if (item.kind !== undefined || (item.id !== upper && item.id !== lower)) return item;
    const edge = item.id === upper ? 'bottom' : 'top';
    const divider: t.KeyValue.Item.Divider | undefined = item.id === marked
      ? { edge, ...ink }
      : undefined;
    return { ...item, divider };
  });
}

function rowDividers(): t.KeyValue.Item[] {
  const { upper, lower, ink } = dividerSample;
  const x = 20;
  const sectionBreak = { kind: 'hr', thickness: 3, y: 12 } as const;
  return [
    { kind: 'title', v: 'Row dividers' },
    { k: 'boolean', v: 'true', mono, divider: 'bottom' },
    { id: upper, k: 'truncate', v: 'Yes', mono, x, y: [1, 2], divider: { edge: 'bottom', ...ink } },
    { id: lower, k: 'columns.gap', v: '12 px', mono, x },
    sectionBreak,
    { k: 'label-1', v: 'foo' },
    { k: 'label-2', v: 'bar' },
    {
      k: 'description',
      v: (
        <>
          A value that spans<br />two lines
        </>
      ),
      divider: 'bottom',
    },
    { k: 'status', v: 'Ready' },
    sectionBreak,
    { k: 'item-1', v: 'bottom · [1, 2]', mono, divider: { edge: 'bottom', dash: [1, 2] } },
    { k: 'item-2', v: 'bottom · [3, 3]', mono, divider: { edge: 'bottom', dash: [3, 3] } },
    { k: 'item-3', v: 'bottom · [7, 3]', mono, divider: { edge: 'bottom', dash: [7, 3] } },
    { k: 'item-4', v: 'none · item-5 owns line', mono },
    {
      k: 'item-5',
      v: 'top · [3, 2] · 30%',
      mono,
      x,
      divider: { edge: 'top', dash: [3, 2], opacity: 0.3 },
    },
  ];
}

function cursorAlignment(): t.KeyValue.Item[] {
  const styles = {
    key: css({
      paddingInlineStart: '8px',
      whiteSpace: 'nowrap',
      fontVariantNumeric: 'tabular-nums',
    }),
    value: css({
      display: 'block',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
    }),
    card: css({ backgroundColor: Color.ruby(0.2), padding: '4px 8px' }),
  };
  const card = (
    <div data-cursor-alignment-value='id' className={styles.card.class}>
      <strong>Document ID</strong>
      <div>
        <code>example:7b4e</code>
      </div>
    </div>
  );
  const rows = [
    ['3', 'item:change'],
    ['2', 'item:select'],
    ['id', card],
    ['1', 'view:open'],
  ] as const;
  return rows.map(([key, value]) => ({
    id: `cursor-alignment:${key}`,
    k: <span className={styles.key.class}>{key}</span>,
    v: Is.string(value)
      ? <span data-cursor-alignment-value={key} className={styles.value.class}>{value}</span>
      : value,
  }));
}

function simple(): t.KeyValue.Item[] {
  return [
    { kind: 'title', v: 'Video Stream' },
    { kind: 'row', k: 'id', v: 'f3e1c4a9-278b-44e9-9b71-23e2e3a16c8b' },
    { kind: 'row', k: 'resolution', v: '1920×1080' },
    { kind: 'row', k: 'fps', v: '60' },
    { kind: 'row', k: 'device', v: 'Logitech BRIO 4K' },
  ];
}

function comprehensive(): t.KeyValue.Item[] {
  const audioInset = [25, 10] as const;
  return [
    { kind: 'title', v: 'Video Stream' },
    { kind: 'row', k: 'id', v: 'crdt:2esGLgD5SoQkeucytmGeadm9cC7y', userSelect: 'text' },
    { kind: 'row', k: 'resolution', v: '1920×1080' },
    { kind: 'row', k: 'fps', v: '60' },
    { kind: 'row', k: 'device', v: 'Logitech BRIO 4K' },

    { kind: 'hr' },

    { kind: 'title', v: ['Audio Input', 'Right Aligned Title'] },
    { k: 'label', v: 'Yeti Nano', x: audioInset },
    { k: 'sampleRate', v: '48000 Hz', x: audioInset },
    { k: 'channels (↑6 ↓5 px)', v: '2', y: [6, 5], x: audioInset },

    { kind: 'spacer', size: 8 },

    { kind: 'title', v: <Foo hangIcon />, y: [20, 8] },
    { k: 'boolean', v: 'true', mono, divider: 'bottom' },
    { k: 'truncate', v: 'Yes', mono, divider: { edge: 'bottom', dash: [3, 2] } },
    { k: 'columns.gap', v: '12 px', mono },

    { kind: 'hr', x: 45, y: [20, 5], thickness: 3 },

    { k: 'key for long value →', v: Str.lorem },
    { k: Str.lorem, v: '← value for long key' },
    {
      k: 'status',
      v: <Bullet.UI dot={{ fill: Color.GREEN }} />,
    },

    { kind: 'hr', y: [25, 10], thickness: 6 },
    { k: 'link', v: 'https://fs.db.team', mono, href: true },
    { k: 'theme', v: 'Dark' },
    { k: 'element', v: <Foo /> },
    { k: <CounterLabel />, v: <Counter label='Comprehensive counter' /> },
    { k: 'chip', v: <Chip.UI>1,234 dB</Chip.UI> },

    { kind: 'hr' },
    { k: 'action', v: <KeyValue.ActionButton label='Save' onClick={() => logAction('save')} /> },
  ];
}

function Foo({ hangIcon }: { hangIcon?: boolean }) {
  const grid = css({ display: 'grid', gridTemplateColumns: hangIcon ? '0 auto' : 'auto auto' });
  const label = css({ backgroundColor: Color.ruby(0.1) });
  const icon = css(label, { justifySelf: 'end', paddingInlineEnd: '3px' });
  return (
    <div className={grid.class}>
      <span className={icon.class}>🐷</span>
      <span className={label.class}>Foo</span>
    </div>
  );
}

function actionButtons(): t.KeyValue.Item[] {
  return [
    { kind: 'title', v: 'Action Buttons' },
    { k: 'save', v: <KeyValue.ActionButton label='Save' onClick={() => logAction('save')} /> },
    {
      k: 'save a copy',
      v: <KeyValue.ActionButton label='Save a Copy' onClick={() => logAction('save-copy')} />,
    },
    {
      k: 'delete (disabled)',
      v: (
        <KeyValue.ActionButton
          label='Delete'
          enabled={false}
          onClick={() => logAction('delete')}
        />
      ),
    },
    { kind: 'hr' },
    {
      k: '',
      v: (
        <div className={Styles.actions.class}>
          <KeyValue.ActionButton label='Cancel' onClick={() => logAction('cancel')} />
          <KeyValue.ActionButton label='Save' onClick={() => logAction('save')} />
        </div>
      ),
    },
  ];
}

function logAction(action: string) {
  console.info('⚡️ KeyValue.ActionButton:', action);
}

function opacity(): t.KeyValue.Item[] {
  const x = [15, 0] as const;
  return [
    { kind: 'title', v: 'Opacity Variants' },
    { kind: 'row', k: 'default', v: 'Hello, world', x },
    { kind: 'row', k: 'uniform opacity', v: '0.3', opacity: 0.3, x },
    { kind: 'row', k: 'key opacity 1', v: 'hello', opacity: { k: 1 }, x },
    { kind: 'row', k: 'value opacity 0.5', v: '👋', opacity: { v: 0.5 }, x },
  ];
}

function recursive(): t.KeyValue.Item[] {
  return [
    { kind: 'title', v: 'Recursive Item Group' },
    { id: 'row:standalone-a', kind: 'row', k: 'standalone row A', v: 'independent' },
    {
      id: 'compound',
      kind: 'group',
      items: [
        { id: 'compound.primary', kind: 'row', k: 'group row', v: 'moves as one' },
        {
          id: 'compound.nested-1',
          kind: 'row',
          k: <span className={Styles.nestedKey.class}>nested row 1</span>,
          v: 'right flush',
        },
        {
          id: 'compound.nested-2',
          kind: 'row',
          k: <span className={Styles.nestedKey.class}>nested row 2</span>,
          v: 'right flush',
        },
      ],
    },
    { id: 'hr:outside-group', kind: 'hr', y: [8, 8] },
    { id: 'row:standalone-b', kind: 'row', k: 'standalone row B', v: 'independent' },
    { id: 'row:standalone-c', kind: 'row', k: 'standalone row C', v: 'independent' },
  ];
}

function reorder(): t.KeyValue.Item[] {
  return [
    { id: 'stream:title', kind: 'title', v: 'Reorder Sample' },
    { id: 'stream:id', kind: 'row', k: 'id', v: 'crdt:2esGLgD5SoQkeucytmGeadm9cC7y' },
    { id: 'stream:resolution', kind: 'row', k: 'resolution', v: '1920×1080' },
    { id: 'stream:fps', kind: 'row', k: 'fps', v: '60' },
    { id: 'stream:device', kind: 'row', k: 'device', v: 'Logitech BRIO 4K' },
    { id: 'stream:hr', kind: 'hr' },
    { id: 'stream:status', kind: 'row', k: 'status', v: 'active' },
  ];
}

const counterFocus = FocusStyle.outline('--counter-focus');

function counterClass(style?: t.Style.Input) {
  const base = css({
    '--counter-focus-offset': '1px',
    display: 'inline-block',
    padding: '0 6px',
    borderRadius: 4,
    backgroundColor: Color.ruby(0.4),
  });
  return FocusStyle.compose({ ...counterFocus, style: css(base, style) }).class;
}

function CounterLabel() {
  return <span tabIndex={0} className={counterClass()}>counter</span>;
}

function Counter({ label }: { label: string }) {
  const [value, setValue] = useState(42);
  const style = css({ minWidth: '3ch', fontFamily: 'monospace', textAlign: 'center' });
  return (
    <div
      role='spinbutton'
      aria-label={label}
      aria-valuenow={value}
      tabIndex={0}
      className={counterClass(style)}
      onKeyDown={(e) => {
        if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
        if (e.defaultPrevented || e.nativeEvent.isComposing) return;
        if (Keyboard.Is.modified(Keyboard.modifiers(e))) return;
        e.preventDefault();
        const step = e.key === 'ArrowUp' ? 1 : -1;
        setValue((prev) => prev + step);
      }}
    >
      {value}
    </div>
  );
}

function links(): t.KeyValue.Item[] {
  return [
    { id: 'links:alpha', k: 'Alpha', v: 'A', href: 'https://example.com/a' },
    { id: 'links:bravo', k: 'Bravo', v: 'Plain text' },
    {
      id: charlie,
      k: 'Charlie',
      v: (
        <span className={Styles.actions.class}>
          <A href='https://example.com/c1' target='_blank'>C1</A>
          <A href='https://example.com/c2' target='_blank'>C2</A>
        </span>
      ),
    },
    { id: 'links:delta', k: 'Delta', v: 'Plain text' },
    { id: 'links:echo', k: 'Echo', v: 'E', href: 'https://example.com/e' },
    { id: 'links:foxtrot', k: 'Foxtrot', v: <Counter label='Foxtrot counter' /> },
    { kind: 'hr', y: [15, 5] },
    { kind: 'title', v: 'Link Variants' },
    {
      kind: 'row',
      k: 'href: string',
      v: 'https://example.com/string',
      href: 'https://example.com/string',
    },
    {
      kind: 'row',
      k: 'display: trim-http',
      v: 'https://example.com/trim-me',
      href: { infer: true, display: 'trim-http' },
    },
    { kind: 'hr', y: [15, 15] },
    {
      kind: 'row',
      k: 'href: true',
      v: 'https://example.com/infer',
      href: true,
      mono,
    },
    {
      kind: 'row',
      k: 'href: props-only',
      v: 'https://example.com/inline',
      href: { infer: true, open: 'inline' },
      mono,
    },
    {
      k: 'href: long',
      v: 'https://example.com/foo/bar/baz/long/long/long',
      href: true,
      mono,
    },
    {
      kind: 'row',
      k: 'href: { v: string }',
      v: 'value link',
      href: { v: 'https://example.com/right' },
    },
    {
      kind: 'row',
      k: 'https://example.com/key',
      v: 'href: { k: true }',
      href: { k: true },
      mono,
    },
    {
      kind: 'row',
      k: 'left side link',
      v: 'right side link',
      href: {
        k: 'https://example.com/left',
        v: { href: 'https://example.com/right', open: 'inline' },
      },
    },
    { kind: 'hr', y: [35, 5] },
    { kind: 'title', v: 'Safety (unsafe href ignored)' },
    {
      kind: 'row',
      k: 'javascript: rejected',
      v: 'javascript:alert(1)',
      href: true,
    },
  ];
}
