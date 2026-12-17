import type { FC } from 'react';
import { HarnessHost } from '../Harness.Host/mod.ts';
import { DebugPanel } from '../Harness.Panel.Debug/mod.ts';
import {
  Color,
  COLORS,
  css,
  D,
  ErrorBoundary,
  Is,
  type t,
  useBusController,
  useRubberband,
} from './common.ts';
import { ErrorFallback } from './ui.ErrorFallback.tsx';
import { useMeasurements } from './use.Measurements.ts';

export const Harness: FC<t.HarnessProps> = (props: t.HarnessProps) => {
  useRubberband(props.allowRubberband ?? false);

  /**
   * Hooks:
   */
  const controller = useBusController({
    runOnLoad: true,
    bus: props.instance?.bus,
    id: props.instance?.id,
    bundle: props.spec,
    env: props.env,
  });
  const { instance } = controller;
  const { root, rootRef, hostRef, subjectRef, debugRef, narrow } = useMeasurements(
    controller.ready ? controller.measure : undefined,
    controller.info.instance.session,
  );

  /**
   * Render:
   */
  const styles = {
    reset: css({
      color: COLORS.DARK,
      fontFamily: 'sans-serif',
      fontSize: 16,
    }),
    base: css({
      position: 'relative',
      isolation: 'isolate',
      backgroundColor: Is.num(props.background)
        ? Color.toGrayAlpha(props.background)
        : props.background,
      pointerEvents: 'auto',
      display: 'grid',
      gridTemplateColumns: narrow ? 'minmax(0, 1fr)' : '1fr auto',
      gridTemplateRows: 'minmax(0, 1fr)',
    }),
    host: css({ zIndex: 0 }),
  };

  const elBody = root && Is.bool(narrow) && (
    <ErrorBoundary FallbackComponent={ErrorFallback}>
      <HarnessHost
        instance={instance}
        baseRef={hostRef}
        subjectRef={subjectRef}
        style={styles.host}
      />
      <DebugPanel instance={instance} baseRef={debugRef} harness={root} narrow={narrow} />
    </ErrorBoundary>
  );

  return (
    <div
      ref={rootRef}
      data-component={D.displayName}
      tabIndex={-1}
      className={css(styles.reset, styles.base, props.style).class}
    >
      {elBody}
    </div>
  );
};
