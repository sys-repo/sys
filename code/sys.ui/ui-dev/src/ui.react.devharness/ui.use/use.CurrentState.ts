import { useEffect, useState } from 'react';
import { DevBus } from '../u/m.Bus/mod.ts';
import { RxBus } from '../u/m.RxBus/mod.ts';
import { Rx, type t } from './common.ts';

type C = t.DevInfoChanged;
type Unchanged = (prev: C, next: C) => boolean;

/**
 * HOOK: monitors change in the current state.
 */
export function useCurrentState(
  instance: t.DevInstance,
  options: { distinctUntil?: Unchanged } = {},
) {
  const { distinctUntil } = options;
  const busid = RxBus.instance(instance.bus);

  const [info, setInfo] = useState<t.DevInfo>();

  /**
   * [Lifecycle]
   */
  useEffect(() => {
    const events = DevBus.Events({ instance });

    events.info.changed$
      .pipe(Rx.distinctUntilChanged((p, n) => (distinctUntil ? distinctUntil(p, n) : false)))
      .subscribe((e) => setInfo(e.info));

    return () => events.dispose();
  }, [busid, instance.id]);

  /**
   * [API]
   */
  return { info };
}
