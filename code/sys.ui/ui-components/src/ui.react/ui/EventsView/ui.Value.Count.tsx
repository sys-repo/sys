import { Button } from '../Button/mod.ts';
import { DisclosureGlyph } from '../Buttons.Disclosure/ui.Glyph.tsx';
import { css, Num, type t } from './common.ts';

type Props = {
  readonly total: number;
  readonly shown: number;
  readonly showChevron?: boolean;
  readonly theme?: t.CommonTheme;
  readonly panel?: t.Panel;
};

export function Count({ total, shown, theme, panel, showChevron }: Props) {
  const count = Num.toString(total);
  const text = panel?.expanded && shown < total ? `${Num.toString(shown)} of ${count}` : count;
  const selection = panel && showChevron ? 'none' : undefined;
  const styles = {
    caption: css({ fontFamily: 'sans-serif', userSelect: selection, WebkitUserSelect: selection }),
    trigger: css({ display: 'inline-flex', alignItems: 'center', gap: 3 }),
  };
  const caption = <span style={styles.caption.style}>{text}</span>;
  if (!panel) return caption;
  const label = showChevron
    ? (
      <span className={styles.trigger.class}>
        {caption}
        <DisclosureGlyph expanded={panel.expanded} size={14} />
      </span>
    )
    : caption;
  return (
    <Button
      label={label}
      tone='accent'
      theme={theme}
      tooltip='Show or hide supplied events'
      aria-expanded={panel.expanded}
      aria-controls={panel.controls}
      onClick={panel.onToggle}
    />
  );
}
