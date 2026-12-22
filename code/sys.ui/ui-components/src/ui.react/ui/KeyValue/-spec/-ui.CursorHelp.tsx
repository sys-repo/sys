import type React from 'react';
import { Color, css, Dev, Str, type t } from './common.ts';

type Step = { readonly gesture: string; readonly text: string };

export type CursorHelpProps = {
  readonly theme?: t.CommonTheme;
  readonly extraSteps?: readonly Step[];
  readonly style?: t.Style.Input;
};

const steps: readonly Step[] = [
  { gesture: '↑/↓', text: 'moves between siblings.' },
  { gesture: 'Option + ↑/↓', text: 'moves to the block edge, then across the divider.' },
  { gesture: 'Home/End · Command/Ctrl + ↑/↓', text: 'moves to the first/last sibling.' },
  { gesture: 'Enter', text: 'moves to the first navigable child of a group.' },
  { gesture: 'Esc', text: 'returns to the parent group or clears the cursor at the top level.' },
  { gesture: 'Tab', text: 'goes to the first tab stop in this item or the next one after it.' },
  { gesture: 'Shift+Tab', text: 'goes to the last stop before this item or leaves the table.' },
];

const toMarkdown = (items: readonly Step[]) => {
  const intro = Str.dedent(`
    Tab to the table or \`Option-click\` an item.
    If nothing is current, press \`Enter\`, \`↓\` or \`Option + Enter\` to start at the first navigable item, or \`↑\` for the last.

    **While browsing:**
  `);
  const list = items.map((step) => `- \`${step.gesture}\` ${step.text}`).join('\n');
  const controls = Str.dedent(`
    **On a control**, Tab and Shift+Tab follow the browser’s order. Press \`Esc\` to resume browsing unless the control uses it first.
    On a link, button or switch, unclaimed \`↑/↓\` can move to a sibling.
  `);
  return `${intro}\n\n${list}\n\n${controls}`;
};

export const CursorHelp: React.FC<CursorHelpProps> = (props) => {
  const theme = Color.theme(props.theme);
  const styles = {
    base: css({
      color: Color.alpha(theme.fg, 0.66),
      marginTop: 5,
      marginBottom: 8,
      marginLeft: 8,
    }),
  };

  return (
    <Dev.Help.Markdown.UI
      value={toMarkdown([...steps, ...(props.extraSteps ?? [])])}
      theme={theme.name}
      style={css(styles.base, props.style)}
    />
  );
};
