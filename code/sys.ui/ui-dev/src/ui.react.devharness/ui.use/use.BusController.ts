import { useEffect, useRef, useState } from 'react';
import { startController } from '../u/m.Bus/Bus.Controller.ts';
import { DEFAULTS, Rx, RxBus, slug, type t, Time } from './common.ts';

type Id = string;

/**
 * Hook: Setup and lifecycle of the event-bus controller.
 */
export function useBusController(
  args: {
    bus?: t.EventBus;
    id?: Id;
    bundle?: t.SpecImport | t.SpecImporter | t.TestSuiteModel;
    env?: t.DevEnvVars;
    runOnLoad?: boolean;
  } = {},
) {
  const id = args.id ?? useRef(`dev.instance.${slug()}`).current;
  const bus = args.bus ?? useRef(RxBus()).current;
  const instance = { bus, id };
  const busid = RxBus.instance(bus);

  const [info, setInfo] = useState<t.DevInfo>(DEFAULTS.info);
  const controller = useRef<ReturnType<typeof startController>>(undefined);

  /**
   * Lifecycle
   */
  useEffect(() => {
    const env = args.env;
    controller.current = startController({ instance, env });
    const { events } = controller.current;
    events.info.changed$.pipe(Rx.filter((e) => !!e.info)).subscribe((e) => setInfo(e.info));

    /**
     * Initialize.
     */
    const time = Time.until(events.dispose$);
    time.delay(0, async () => {
      const bundle = typeof args.bundle === 'function' ? args.bundle() : args.bundle;
      await events.load.fire(bundle);
      if (args.runOnLoad) events.run.fire();
    });

    return events.dispose;
  }, [id, busid, !!args.bundle, !!args.env]);

  /**
   * API
   */
  return {
    instance,
    info,
    get events() {
      return controller.current?.events;
    },
    get measure() {
      return controller.current?.measure;
    },
    get ready(): boolean {
      return !!info.render.props;
    },
  } as const;
}
