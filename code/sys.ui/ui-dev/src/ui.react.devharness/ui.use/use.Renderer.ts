import { useEffect, useState } from 'react';
import { DevBus } from '../u/m.Bus/mod.ts';
import { DEFAULTS, Is, type t } from './common.ts';
import { useRedrawEvent } from './use.RedrawEvent.ts';

export function useRenderer(instance: t.DevInstance, renderer?: t.DevRendererRef) {
  const id = renderer?.id ?? '';

  const [element, setElement] = useState<t.RenderedResult>(null);
  const redraw = useRedrawEvent(instance, [renderer]);

  /**
   * Lifecycle
   */
  useEffect(() => {
    const events = DevBus.events(instance);

    const update = async (res: t.RenderedResult | Promise<t.RenderedResult>) => {
      const el = Is.promise(res) ? await res : res;
      setElement(el);
    };

    events.info.fire().then(({ info }) => {
      if (!renderer || !info || events.disposed) return;
      update(render(info, renderer));
    });

    return events.dispose;
  }, [id, redraw.count, !!renderer]);

  /**
   * API
   */
  return { element } as const;
}

/**
 * Helpers
 */

function render(info: t.DevInfo, renderer: t.DevRendererRef) {
  const size = info.render.props?.size ?? DEFAULTS.size;
  return renderer.fn({ id: renderer.id, size });
}
