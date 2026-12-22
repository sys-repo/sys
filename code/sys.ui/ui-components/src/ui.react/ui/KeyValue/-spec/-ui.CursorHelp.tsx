import type React from 'react';
import { Color, css, Dev, Obj, Str, type t, UserAgent } from './common.ts';
import { hasPageBlocks } from '../m.Cursor/u/u.block.ts';
import { itemsAtScope } from '../m.Cursor/u/u.resolve.ts';

type Step = { readonly gesture: string; readonly text: string };

export type CursorHelpProps = {
  readonly theme?: t.CommonTheme;
  readonly items: readonly t.KeyValue.Item[];
  readonly current?: t.KeyValue.Cursor.Target;
  readonly reorder?: boolean;
  readonly extraSteps?: readonly Step[];
  readonly style?: t.Style.Input;
};

export function cursorModifiers() {
  return UserAgent.current.is.apple
    ? { option: 'Option', command: 'Command' }
    : { option: 'Alt', command: 'Ctrl' };
}

function toMarkdown(props: CursorHelpProps) {
  const { option, command } = cursorModifiers();
  const path = Obj.Path.slice(props.current?.path ?? [], 0, -1);
  const siblings = itemsAtScope(props.items, path);
  const steps: Step[] = [{ gesture: '↑/↓', text: 'moves between siblings.' }];
  if (props.reorder && !path.length && siblings.length > 1) {
    steps.push({ gesture: `${option} + ↑/↓`, text: 'moves this item one place up or down.' });
  }
  if (hasPageBlocks(siblings)) {
    steps.push({
      gesture: 'PageUp/PageDown',
      text: 'moves to the block edge, then across the divider.',
    });
  }
  steps.push({ gesture: `Home/End · ${command} + ↑/↓`, text: 'moves to the first/last sibling.' });
  if (siblings.some((item) => item.kind === 'group')) {
    steps.push({ gesture: 'Enter', text: 'moves to the first navigable child of a group.' });
  }
  steps.push(
    { gesture: 'Esc', text: 'returns to the parent group or clears the cursor at the top level.' },
    { gesture: 'Tab', text: 'goes to the first tab stop in this item or the next one after it.' },
    { gesture: 'Shift+Tab', text: 'goes to the last stop before this item or leaves the table.' },
    ...(props.extraSteps ?? []),
  );
  const intro = Str.dedent(`
    Tab to the table or \`${option}-click\` an item.
    If nothing is current, press \`Enter\`, \`↓\` or \`${option} + Enter\` to start at the first navigable item, or \`↑\` for the last.

    **While browsing:**
  `);
  const list = steps.map((step) => `- \`${step.gesture}\` ${step.text}`).join('\n');
  const controls = Str.dedent(`
    **On a control**, Tab and Shift+Tab follow the browser’s order. Press \`Esc\` to resume browsing unless the control uses it first.
    On a link, button or switch, unclaimed \`↑/↓\` can move to a sibling.
  `);
  return `${intro}\n\n${list}\n\n${controls}`;
}

export const CursorHelp: React.FC<CursorHelpProps> = (props) => {
  if (!props.items.length) return null;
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
      value={toMarkdown(props)}
      theme={theme.name}
      style={css(styles.base, props.style)}
    />
  );
};
