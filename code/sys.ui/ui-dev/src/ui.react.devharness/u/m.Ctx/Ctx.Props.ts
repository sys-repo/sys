import { measurementStatus } from '../m.Bus/Bus.MemoryState.ts';
import { CtxPropsDebug } from './Ctx.Props.Debug.ts';
import { CtxPropsHost } from './Ctx.Props.Host.ts';
import { CtxPropsSubject } from './Ctx.Props.Subject.ts';
import { DEFAULTS, Rx, type t } from './common.ts';
import type { PropArgs } from './common.types.ts';

export async function CtxProps(events: t.DevEvents) {
  let _revision = 0;
  let _current = (await events.info.get()).render.props ?? DEFAULTS.props;

  const CHANGED: t.DevInfoChangeMessage[] = ['props:write', 'reset'];
  events.props.changed$.pipe(Rx.filter((e) => CHANGED.includes(e.message))).subscribe((e) => {
    const props = e.info.render.props;
    // A resize updates dimensions, not the pending configuration or its flush revision.
    if (_revision > 0 && props && measurementStatus(e.info)) {
      _current = { ..._current, size: props.size };
      return;
    }
    _current = props ?? DEFAULTS.props;
    _revision = 0;
  });

  const propArgs: PropArgs = {
    events,
    current() {
      // Detach the width before the first setter in a batch. Keep nested controls and
      // host layers live, but don't let a resize publish an unflushed DEBUG width.
      if (_revision === 0) _current = { ..._current, debug: { ..._current.debug } };
      return _current;
    },
    changed: () => {
      _revision++;
      events.props.flush.pending(_revision);
    },
  };

  return {
    get current() {
      return _current;
    },
    get pending() {
      return _revision > 0;
    },
    setters: {
      subject: CtxPropsSubject(propArgs),
      host: CtxPropsHost(propArgs),
      debug: CtxPropsDebug(propArgs),
    },
  };
}
