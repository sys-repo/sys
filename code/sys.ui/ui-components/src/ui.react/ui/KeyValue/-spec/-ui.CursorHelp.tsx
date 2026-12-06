import React from 'react';
import { Color, css, Dev, Str, type t } from './common.ts';

type Step = { readonly gesture: string; readonly text: string };

export type CursorHelpProps = {
  readonly theme?: t.CommonTheme;
  readonly extraSteps?: readonly Step[];
  readonly style?: t.Style.Input;
};

const steps: readonly Step[] = [
  { gesture: 'Option + ←/→', text: 'enters key/value lanes.' },
  { gesture: '↑/↓', text: 'moves cursor.' },
  { gesture: 'Option + ↑/↓', text: 'moves by hr-delimited blocks.' },
  { gesture: 'Home/End · Command/Ctrl + ↑/↓', text: 'moves to the first/last sibling.' },
  { gesture: 'Enter', text: 'enters groups.' },
  { gesture: 'Esc', text: 'steps out of the lane or group; at the root, clears the cursor.' },
];

const toMarkdown = (items: readonly Step[]) => {
  const intro = Str.dedent(`
    Tab to the table. With no current item, \`Enter\` or \`↓\` starts at the first addressable item; \`↑\` starts at the last.
    \`Option-click\` picks an item directly; \`Option + Enter\` starts at the first if none is current.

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
