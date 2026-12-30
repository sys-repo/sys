import { motion, useSpring, useTransform } from 'motion/react';
import React from 'react';
import { MdChevronLeft } from 'react-icons/md';

import { Color, css, D, Is, Obj, Style, type t, useCurrentState } from './common.ts';
import { PanelFooter, PanelHeader } from '../Harness.Panel.Edge/mod.ts';
import { DebugPanelBody as Body } from './ui.Panel.Body.tsx';
import { useReveal } from './use.Reveal.ts';

export type DebugPanelProps = {
  instance: t.DevInstance;
  harness: HTMLDivElement;
  narrow: boolean;
  baseRef?: React.Ref<HTMLDivElement>;
  theme?: t.CommonTheme;
  style?: t.CssInput;
};

const EDGE = { lip: 8, grip: 24, gutter: 12, overshoot: 3 } as const;

export const DebugPanel: React.FC<DebugPanelProps> = (props) => {
  const { instance, harness, narrow } = props;
  const theme = Color.theme(props.theme);
  const panelId = React.useId();

  const current = useCurrentState(instance, { distinctUntil });
  const renderProps = current.info?.render.props;
  const debug = renderProps?.debug;
  const width = debug?.width === null ? null : Math.max(0, debug?.width ?? 0);
  const placement = !width ? 'disabled' : narrow ? 'detached' : 'docked';
  const detached = placement === 'detached';
  const reveal = useReveal(harness, placement);
  const { revealed } = reveal;
  const retracted = detached && !revealed;

  // Match Theme.background's dark host without changing DEBUG's own palette.
  const darkHost = renderProps?.host.backgroundColor === Color.DARK;
  const travel = useTravel(harness, detached, revealed, darkHost);

  React.useEffect(() => {
    const sheet = Style.Dom.stylesheet();
    sheet.rule(`[data-component="${D.displayName}"] hr`, {
      border: 'none',
      borderTop: '1px solid',
      borderColor: Color.alpha(theme.fg, 0.2),
    });
  }, [theme.fg]);

  // Zero keeps controls mounted; null deliberately discards them.
  if (Is.nil(width)) return null;

  /**
   * Render:
   */
  const styles = {
    // Docking reserves width only. Never let DEBUG's intrinsic height size the host row.
    clip: css({
      position: detached ? 'absolute' : 'relative',
      width: detached ? undefined : width,
      inset: detached ? 0 : undefined,
      zIndex: detached ? 1 : undefined,
      display: width ? 'block' : 'none',
      // Paint the dock divider without taking a pixel from either measured box.
      boxShadow: placement === 'docked' ? `-1px 0 0 ${Color.toGrayAlpha(-0.1)}` : undefined,
      overflow: detached ? 'clip' : undefined,
      pointerEvents: detached ? 'none' : undefined,
    }),
    edge: css({
      position: 'absolute',
      inset: detached ? '0 0 0 auto' : 0,
      width: detached
        ? `min(100%, ${width + EDGE.grip}px, max(${EDGE.grip + 1}px, 100% - ${EDGE.gutter}px))`
        : undefined,
      display: 'grid',
      gridTemplateColumns: 'minmax(0, 1fr)',
      gridTemplateRows: 'minmax(0, 1fr)',
      // Blank clicks keep Tab and Escape local to DEBUG. Only controls draw a focus ring.
      outline: 'none',
      // Keep the pointer inside the stationary edge through travel and overshoot.
      pointerEvents: revealed ? 'auto' : undefined,
      // Keep the right edge opaque for the few pixels the drawer travels past open.
      boxShadow: detached ? `inset -${EDGE.overshoot}px 0 ${theme.bg}` : undefined,
    }),
    // Reserve the same rail throughout travel, even when the tab isn't painted.
    travel: css({
      display: 'grid',
      gridTemplateColumns: detached ? `minmax(0, 1fr) min(100%, ${EDGE.grip}px)` : 'minmax(0, 1fr)',
      backgroundColor: detached ? theme.bg : undefined,
    }),
    base: css({
      overflow: 'hidden',
      display: 'grid',
      minWidth: 0,
      minHeight: 0,
      gridTemplateRows: 'auto minmax(0, 1fr) auto',
      color: detached ? theme.fg : undefined,
    }),
    grip: css({
      position: 'absolute',
      inset: '0 0 0 auto',
      zIndex: 1,
      width: `min(100%, ${revealed ? EDGE.grip : EDGE.lip}px)`,
      padding: 0,
      border: 0,
      backgroundColor: 'transparent',
      color: theme.fg,
      pointerEvents: revealed ? 'none' : 'auto',
      cursor: retracted ? 'pointer' : undefined,
      ':focus-visible': { outline: `2px solid ${theme.fg}`, outlineOffset: -2 },
    }),
    handle: css({
      position: 'absolute',
      top: '50%',
      right: 0,
      transform: 'translateY(-50%)',
      width: 14.5,
      height: 32.5,
      display: 'grid',
      placeContent: 'center',
      borderRadius: '3.25px 0 0 3.25px',
      backgroundColor: theme.bg,
      lineHeight: 0,
    }),
    body: css({
      position: 'relative',
      Scroll: debug?.body.scroll,
      Padding: debug?.body.padding,
      display: 'grid',
    }),
  };

  return (
    <div className={styles.clip.class}>
      <motion.div
        ref={reveal.region}
        tabIndex={placement === 'docked' || revealed ? -1 : undefined}
        style={{ filter: travel.filter }}
        data-component={`${D.displayName}.Edge`}
        className={styles.edge.class}
        {...reveal.handlers}
      >
        {detached && (
          <button
            ref={reveal.grip}
            type='button'
            aria-label='DEBUG panel'
            aria-expanded={revealed}
            aria-controls={panelId}
            aria-disabled={revealed || undefined}
            tabIndex={revealed ? -1 : undefined}
            className={styles.grip.class}
            onClick={retracted ? reveal.onReveal : undefined}
          >
            <motion.span
              aria-hidden='true'
              className={styles.handle.class}
              style={{ opacity: travel.tab }}
            >
              <MdChevronLeft size={18} />
            </motion.span>
          </button>
        )}
        <motion.div className={styles.travel.class} style={{ transform: travel.transform }}>
          <motion.div
            ref={props.baseRef}
            style={{ opacity: travel.content }}
            id={panelId}
            data-component={D.displayName}
            inert={retracted || !width}
            className={css(styles.base, props.style).class}
          >
            <PanelHeader instance={instance} current={debug?.header} />
            <div className={styles.body.class}>
              <Body instance={instance} current={current.info} />
            </div>
            <PanelFooter instance={instance} current={debug?.footer} />
          </motion.div>
        </motion.div>
      </motion.div>
    </div>
  );
};

/** One spring for the entire drawer. Percentage travel follows the capped box without reads. */
function useTravel(harness: HTMLElement, detached: boolean, revealed: boolean, darkHost: boolean) {
  const animate = useMotionAllowed(harness);
  const progress = useSpring(0, {
    stiffness: 3364,
    damping: 99,
    mass: 1,
    restDelta: 0.0005,
    restSpeed: 0.027,
  });
  const target = revealed ? 1 : 0;
  React.useLayoutEffect(() => {
    if (detached && animate) progress.set(target);
    else progress.jump(target);
  }, [detached, animate, progress, target]);

  const closed = `translate3d(calc(100% - ${EDGE.lip}px), 0, 0)`;
  const open = 'translate3d(calc(0% - 0px), 0, 0)';
  // Shadow the combined silhouette so the tab never casts a shadow onto DEBUG.
  const lip = darkHost
    ? `drop-shadow(-2.5px 0 5.75px ${Color.alpha(Color.BLACK, 0.7)})`
    : `drop-shadow(-2.5px 0 4px ${Color.alpha(Color.BLACK, 0.2)})`;
  const panel = `drop-shadow(-6px 0 9px ${Color.alpha(Color.BLACK, darkHost ? 0.6 : 0.24)})`;
  // Allow a small rebound only at the open end. Never pull the lip out of reach.
  const overshoot = `translate3d(calc(0% - ${EDGE.overshoot}px), 0, 0)`;
  const transform = useTransform(progress, [0, 1, 1.0075], [closed, open, overshoot]);
  const filter = useTransform(progress, [0, 1], [lip, panel]);
  const content = useTransform(progress, [0.25, 0.95], [0, 1]);
  const tab = useTransform(progress, [0, 0.16], [1, 0]);

  if (!detached) return { transform: 'none', filter: 'none', content: 1, tab: 0 };
  if (animate) return { transform, filter, content, tab };
  return {
    transform: revealed ? open : closed,
    filter: revealed ? panel : lip,
    content: target,
    tab: 1 - target,
  };
}

/** Track live preference changes in the harness's own window. */
function useMotionAllowed(harness: HTMLElement) {
  const preference = React.useMemo(() => {
    const view = harness.ownerDocument.defaultView;
    const media = view?.matchMedia?.('(prefers-reduced-motion: no-preference)');
    return {
      subscribe(notify: () => void) {
        media?.addEventListener('change', notify);
        return () => media?.removeEventListener('change', notify);
      },
      allowed: () => media?.matches ?? false,
    };
  }, [harness]);
  return React.useSyncExternalStore(preference.subscribe, preference.allowed, () => false);
}

const distinctUntil = (p: t.DevInfoChanged, n: t.DevInfoChanged) => {
  const prev = p.info;
  const next = n.info;
  if (prev.run.results?.tx !== next.run.results?.tx) return false;
  if (!Obj.eql(prev.render.revision, next.render.revision)) return false;
  return true;
};
