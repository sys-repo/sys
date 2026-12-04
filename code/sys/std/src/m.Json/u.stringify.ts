import { Is, type t } from './common.ts';

/** Serialize only captured JSON data; never pass caller-owned objects to the encoder. */
export const stringify: t.Json.Lib['stringify'] = (input, space = 0) => {
  if (!Is.number(space) && !(Is.str(space) && !/[^ \t\r\n]/.test(space))) {
    throw new TypeError('Expected a numeric indent or JSON whitespace.');
  }
  return JSON.stringify(capture(input), null, space);
};

function capture(input: unknown): unknown {
  // An unfinished ancestor is a cycle. A finished sibling can be encoded again by value.
  const active = new WeakSet<object>();
  const captured = new WeakMap<object, object>();

  function visit(value: unknown): unknown {
    if (value === null || Is.bool(value) || Is.str(value) || Number.isFinite(value)) return value;
    if (!Is.object(value)) throw new TypeError('Expected JSON data.');
    if (active.has(value)) throw new TypeError('Circular JSON input.');
    const previous = captured.get(value);
    if (previous) return previous;

    const array = Is.array(value);
    const proto = Object.getPrototypeOf(value);
    if (proto !== null && proto !== (array ? Array.prototype : Object.prototype)) {
      throw new TypeError('Expected a plain JSON record or array.');
    }
    if (proto && 'toJSON' in proto && !Object.hasOwn(value, 'toJSON')) {
      throw new TypeError('Unexpected inherited JSON hook.');
    }
    const copy = array ? Object.setPrototypeOf([], null) : Object.create(null);
    active.add(value);
    let entries = 0;
    for (const key of Reflect.ownKeys(value)) {
      if (array && key === 'length') continue;
      const desc = Object.getOwnPropertyDescriptor(value, key);
      if (!Is.str(key) || !desc?.enumerable || !Object.hasOwn(desc, 'value')) {
        throw new TypeError('Expected an enumerable string-keyed JSON data property.');
      }
      if (array && key !== String(entries)) throw new TypeError('Expected a dense JSON array.');
      copy[key] = visit(desc.value);
      entries++;
    }
    if (array && entries !== Object.getOwnPropertyDescriptor(value, 'length')?.value) {
      throw new TypeError('Expected a dense JSON array.');
    }
    active.delete(value);
    captured.set(value, copy);
    return copy;
  }
  return visit(input);
}
