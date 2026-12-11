import { css, Dev, Str, type t } from './common.ts';
import { SAMPLE, type SampleKind } from './-u.sample.items.tsx';
import type { DebugSignals } from './-SPEC.Debug.tsx';

type Props = { debug: DebugSignals; theme?: t.CommonTheme };
type SampleId = SampleKind | 'none';

const samples = [
  { id: 'none', label: 'None' },
  { id: 'simple', label: 'Simple' },
  { id: 'comprehensive', label: 'Comprehensive' },
  { id: 'shared-cursor', label: 'Shared cursor' },
  { id: 'cursor-alignment', label: 'Cursor alignment' },
  { id: 'row-dividers', label: 'Row dividers' },
  { id: 'action-buttons', label: 'Action buttons' },
  { id: 'opacity', label: 'Opacity' },
  { id: 'links', label: 'Links' },
  { id: 'recursive', label: 'Recursive groups' },
  { id: 'reorder', label: 'Reorder' },
] as const satisfies readonly Pick<t.Dev.List.Item<SampleId>, 'id' | 'label'>[];

const sharedCursorHelp = Str.dedent(`
  Two tables share one cursor. **Reset** selects B’s **status** row directly from the host and zeros the counters.

  1. Reset, then \`Tab\` to A. A gets the ring; B keeps **status**. Neither table requested a change.
  2. \`Tab\` to Save and press \`Enter\`. This sample action only counts presses.
  3. \`Tab\` to B and press \`Esc\`. The selection clears; B gets the ring without moving focus.
  4. \`Shift+Tab\` twice to A. \`Enter\` or \`↓\` selects its first row; \`Esc\` then \`↑\` selects its last. Reset again: selection returns to B, even from A.

  In forced colors, check that the selected row is distinguishable and Esc restores the ring.
`);

const cursorAlignmentHelp = Str.dedent(`
  Three text values and a custom two-line card share one value column in this 280px table.
  Tab to the table, then press **Enter → ↓ → ↓ → ↓ → ↑ → Esc** to browse through the card in both directions.
  No value should move as the flash fades or after leaving its row. Esc should return the focus ring.
  With row **3** current, Tab away and Shift+Tab back: only the table ring should flash, then fade.
  Repeat in the other direction using Shift+Tab away and Tab back. The current row should not change.
  Use **render mode** to repeat in static, projection, and reorder.
`);

const rowDividersHelp = Str.dedent(`
  With the cursor enabled, Option-click **truncate**, then click **Swap edge owner**.
  The dashed rule should stay put. The selection should reach it without a bare strip,
  even between dashes or past the inset ends. Dash patterns are \`[ink, gap]\` in CSS pixels.
`);

export function SamplePicker({ debug, theme }: Props) {
  const { sample, items } = debug.props;
  const choices: readonly t.Dev.List.Item<SampleId>[] = samples.map(({ id, label }) => ({
    id,
    label,
    onActivate() {
      const kind = id === 'none' ? undefined : id;
      items.value = SAMPLE.items(kind);
      sample.value = kind;
    },
  }));

  const help = sample.value === 'cursor-alignment'
    ? cursorAlignmentHelp
    : sample.value === 'shared-cursor'
    ? sharedCursorHelp
    : sample.value === 'row-dividers'
    ? rowDividersHelp
    : undefined;
  return (
    <section className={css({ display: 'grid', gap: 4 }).class}>
      <strong>Samples</strong>
      <Dev.List theme={theme} columns={2} selected={sample.value ?? 'none'} items={choices} />
      {help && (
        <Dev.Help.Markdown.UI
          theme={theme}
          value={help}
          style={{ paddingTop: 10, paddingInline: 15 }}
        />
      )}
    </section>
  );
}
