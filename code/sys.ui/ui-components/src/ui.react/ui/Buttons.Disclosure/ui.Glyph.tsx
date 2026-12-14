import { ButtonGlyph, css, D, Icons, type t, useStylesheetRule } from './common.ts';

type Props = {
  readonly expanded: boolean;
  readonly size: t.Pixels;
  readonly duration?: t.Msecs;
};

/** Animate a decorative disclosure chevron. The containing control owns activation. */
export const DisclosureGlyph: t.FC<Props> = ({ expanded, size, duration = D.duration }) => {
  const styles = {
    base: css({
      display: 'grid',
      pointerEvents: 'none',
      // Reflect the whole turn without animating the reflection itself.
      scale: 'var(--sys-disclosure-mirror, 1) 1',
      transform: 'rotate(var(--sys-disclosure-angle))',
    }),
    motion: css({
      '--sys-disclosure-angle': expanded ? '90deg' : '0deg',
      '--sys-disclosure-duration': `${Math.max(0, duration)}ms`,
    }),
  };
  const transition = 'transform var(--sys-disclosure-duration) ease-out';
  const context = '@media (prefers-reduced-motion: no-preference)';
  useStylesheetRule(`.${styles.base.class}`, { transition }, { context });

  return (
    <ButtonGlyph
      ref={syncChevronDirection}
      Glyph={Icons.Chevron.Right}
      size={size}
      className={styles.base.class}
      style={styles.motion.style}
    />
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
