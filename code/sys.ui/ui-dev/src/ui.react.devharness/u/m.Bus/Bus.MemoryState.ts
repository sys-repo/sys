import { DEFAULTS, Id, Is, Obj, RxBus, type t } from './common.ts';

type Revision = { number: number; message: string };

// Private provenance of the exact snapshot carried by props:write. No public event fields,
// controller references or inference from which configuration values happened to change.
const measurements = new WeakMap<t.DevInfo, 'publishing' | 'published' | 'retired'>();
export function measurementStatus(info: t.DevInfo) {
  return measurements.get(info);
}

export type ChangedHandler = (e: ChangedHandlerArgs) => void;
export type ChangedHandlerArgs = { message: t.DevInfoChangeMessage; info: t.DevInfo };

/**
 * Helper/wrapper for managing an in-memory version of the root state tree.
 */
export function BusMemoryState(args: {
  instance: t.DevInstance;
  onChanged?: ChangedHandler;
  env?: t.DevEnvVars;
}) {
  const { env } = args;
  let _revision: Revision = { number: 0, message: 'initial' };
  let _current: t.DevInfo = { ...DEFAULTS.info, env };
  let measurementRevision = 0;

  _current.instance.session = Id.ctx.create();
  _current.instance.bus = RxBus.instance(args.instance.bus);

  function commit(message: t.DevInfoChangeMessage, info: t.DevInfo, base: Revision) {
    // Only reentrant replacement interrupts publication. Completed notifications may
    // still be in transit over an asynchronous bus connection.
    if (measurements.get(_current) === 'publishing') measurements.set(_current, 'retired');
    _current = info;
    _revision = { number: base.number + 1, message };
    args.onChanged?.({ message, info });
  }

  const api = {
    get revision() {
      return { ..._revision };
    },
    get current(): t.DevInfo {
      return { ..._current };
    },
    /** Session check and size-only commit share one synchronous turn. */
    measure(session: string, size: t.DevRenderedSize) {
      const { render, instance } = _current;
      const { props, revision } = render;
      if (session !== instance.session || !props || Obj.eql(props.size, size)) return;
      measurementRevision++;
      const next = {
        ...render,
        props: { ...props, size },
        revision: { ...revision, props: revision.props + 1 },
      };
      const info = { ..._current, render: next };
      measurements.set(info, 'publishing');
      commit('props:write', info, _revision);
      if (_current === info) measurements.set(info, 'published');
      return props.size;
    },
    async change(message: t.DevInfoChangeMessage, change: t.DevInfoMutater | t.DevInfo) {
      /**
       * TODO 🐷
       *   Do this with either
       *    - [JsonPatch] or
       *    - [Automerge]....etc.
       *
       *   Make these options available as an injected plugin (IoC).
       */
      const { session } = _current.instance;
      const before = api.revision;
      const measuredAtStart = measurementRevision;
      const clone = Obj.clone(_current); // TEMP | SLOW (potentially too slow)  🐷

      if (typeof change === 'function') {
        const res = change(clone);
        if (Is.promise(res)) await res;
      }

      // A reset may replace the session while the mutator is pending. Never merge across it.
      if (session !== _current.instance.session) return;
      const changedByAnotherProcess = before.number !== _revision.number;
      const next = changedByAnotherProcess ? mergeDeepRight(_current, clone) : clone;
      // Merging materializes user-defined getters, which can themselves trigger a reset.
      if (session !== _current.instance.session) return;

      // Rebase only the measurement domain of an overlapping whole-state draft.
      const resized = measurementRevision !== measuredAtStart;
      if (
        resized && next.instance.session === _current.instance.session &&
        next.render.props && _current.render.props
      ) {
        next.render.props.size = _current.render.props.size;
        next.render.revision.props += measurementRevision - measuredAtStart;
      }
      commit(message, next, resized ? _revision : before);
    },
  };

  return api;
}

function mergeDeepRight<L extends object, R extends object>(left: L, right: R): L & R {
  return mergeDeep(left, right, new WeakMap()) as L & R;
}

function mergeDeep(left: unknown, right: unknown, seen: WeakMap<object, unknown>): unknown {
  if (!isPlainMergeRecord(left) || !isPlainMergeRecord(right)) return cloneMergeValue(right, seen);

  const res = clonePlainMergeRecord(left, seen);
  for (const key of Reflect.ownKeys(right)) {
    const leftValue = res[key];
    const rightValue = (right as Record<PropertyKey, unknown>)[key];
    res[key] = isPlainMergeRecord(leftValue) && isPlainMergeRecord(rightValue)
      ? mergeDeep(leftValue, rightValue, seen)
      : cloneMergeValue(rightValue, seen);
  }
  return res;
}

function cloneMergeValue(value: unknown, seen: WeakMap<object, unknown>): unknown {
  if (!isPlainMergeRecord(value)) return Obj.clone(value);
  return clonePlainMergeRecord(value, seen);
}

function clonePlainMergeRecord(
  value: Record<PropertyKey, unknown>,
  seen: WeakMap<object, unknown>,
): Record<PropertyKey, unknown> {
  if (seen.has(value)) return seen.get(value) as Record<PropertyKey, unknown>;

  const res: Record<PropertyKey, unknown> = Object.create(Object.getPrototypeOf(value));
  seen.set(value, res);
  for (const key of Reflect.ownKeys(value)) {
    res[key] = cloneMergeValue(value[key], seen);
  }
  return res;
}

function isPlainMergeRecord(value: unknown): value is Record<PropertyKey, unknown> {
  if (value === null || typeof value !== 'object') return false;
  if (Array.isArray(value)) return false;
  if (value instanceof Date || value instanceof RegExp) return false;
  if (value instanceof Map || value instanceof Set) return false;
  if (ArrayBuffer.isView(value) || value instanceof ArrayBuffer) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}
