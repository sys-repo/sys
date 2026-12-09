import { Button, ButtonGlyph, Color, css, D, Icons, type t, useStylesheetRule } from './common.ts';

export const DisclosureButton: t.FC<t.DisclosureButton.Props> = (props) => {
  const { expanded, onToggle, debug = false, size = D.size, duration = D.duration } = props;

  /**
   * Render:
   */
  const styles = {
    base: css({
      backgroundColor: Color.ruby(debug),
      '--sys-disclosure-angle': expanded ? '90deg' : '0deg',
      '--sys-disclosure-duration': `${Math.max(0, duration)}ms`,
    }),
    chevron: css({
      display: 'grid',
      pointerEvents: 'none',
      // Reflect the whole turn without animating the reflection itself.
      scale: 'var(--sys-disclosure-mirror, 1) 1',
      transform: 'rotate(var(--sys-disclosure-angle))',
    }),
  };
  const glyph = `.${styles.chevron.class}`;

  const transition = 'transform var(--sys-disclosure-duration) ease-out';
  const context = '@media (prefers-reduced-motion: no-preference)';
  useStylesheetRule(glyph, { transition }, { context });

  return (
    <Button
      aria-label={props['aria-label']}
      aria-controls={props['aria-controls']}
      aria-expanded={expanded}
      tooltip={props.tooltip}
      enabled={props.enabled}
      theme={props.theme}
      focusBounds='control'
      style={[styles.base, props.style]}
      onClick={() => onToggle({ next: !expanded })}
    >
      <ButtonGlyph
        ref={syncChevronDirection}
        Glyph={Icons.Chevron.Right}
        size={size}
        className={styles.chevron.class}
      />
    </Button>
  );
};

/** Follow computed direction: CSS can override semantic HTML direction. */
function syncChevronDirection(el: HTMLSpanElement | null) {
  const view = el?.ownerDocument.defaultView;
  if (!el || !view) return;

  const sync = () => {
    const mirror = view.getComputedStyle(el).direction === 'rtl' ? '-1' : '1';
    const prop = '--sys-disclosure-mirror';
    if (el.style.getPropertyValue(prop) !== mirror) el.style.setProperty(prop, mirror);
  };

  sync();
  const observer = new view.MutationObserver(sync);
  for (let node: Element | null = el; node; node = node.parentElement) {
    observer.observe(node, { attributes: true, attributeFilter: ['dir', 'class', 'style'] });
  }
  return () => observer.disconnect();
}
