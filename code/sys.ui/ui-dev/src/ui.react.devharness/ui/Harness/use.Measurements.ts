import { useLayoutEffect, useState } from 'react';
import { D, DEFAULTS, Schedule, type t } from './common.ts';

type Box = HTMLDivElement | null;
type Publish = (session: string, size: t.DevRenderedSize) => void;

/** Observe the current nodes together. The controller owns admission and publication. */
export function useMeasurements(publish: Publish | undefined, session: string) {
  const [root, rootRef] = useState<Box>(null);
  const [host, hostRef] = useState<Box>(null);
  const [subject, subjectRef] = useState<Box>(null);
  const [debug, debugRef] = useState<Box>(null);
  const [narrow, setNarrow] = useState<boolean>();

  useLayoutEffect(() => {
    if (!root) return;
    let live = true;
    let queued = false;
    const Resize = root.ownerDocument.defaultView?.ResizeObserver;
    const observer = Resize ? new Resize(invalidate) : undefined;
    for (const node of [root, host, subject, debug]) {
      if (node) observer?.observe(node, { box: 'border-box' });
    }
    invalidate();

    return () => {
      live = false;
      observer?.disconnect();
    };

    function invalidate() {
      if (!live || queued) return;
      queued = true;
      Schedule.micro(() => {
        queued = false;
        if (!live) return;
        const harness = size(root);
        const nextNarrow = harness.width < D.dockWidth;
        // Wait for the new placement to commit before measuring its children.
        if (nextNarrow !== narrow) return setNarrow(nextNarrow);
        publish?.(session, {
          harness,
          host: size(host),
          subject: size(subject),
          debug: size(debug),
        });
      });
    }
  }, [root, host, subject, debug, narrow, publish, session]);

  return { root, rootRef, hostRef, subjectRef, debugRef, narrow } as const;
}

function size(node: Box): t.DevRenderedSize['harness'] {
  if (!node) return DEFAULTS.size.harness;
  const { width, height } = node.getBoundingClientRect();
  return { width, height };
}
