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
  { gesture: 'Enter', text: 'moves to the first navigable child.' },
  { gesture: 'Esc', text: 'returns to the parent group or clears the cursor at the top level.' },
];

const toMarkdown = (items: readonly Step[]) => {
  const intro = Str.dedent(`
    Tab to the table or \`Option-click\` an item.
    With no current item, \`Enter\`, \`↓\` or \`Option + Enter\` starts at the first navigable item; \`↑\` starts at the last.

    With a current item:
  `);
  const list = items.map((step) => `- \`${step.gesture}\` ${step.text}`).join('\n');
  return `${intro}\n\n${list}`;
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
