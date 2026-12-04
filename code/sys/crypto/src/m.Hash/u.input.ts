import { Is, type t } from './common.ts';

const typedArray = Object.getPrototypeOf(Uint8Array.prototype);
const bufferOf = Object.getOwnPropertyDescriptor(typedArray, 'buffer')!.get!;
const offsetOf = Object.getOwnPropertyDescriptor(typedArray, 'byteOffset')!.get!;
const lengthOf = Object.getOwnPropertyDescriptor(typedArray, 'byteLength')!.get!;
const bufferLength = Object.getOwnPropertyDescriptor(ArrayBuffer.prototype, 'byteLength')!.get!;
const resizable = Object.getOwnPropertyDescriptor(ArrayBuffer.prototype, 'resizable')?.get;
const encoder = new TextEncoder();

/** Encode text or borrow the genuine selected range without invoking input accessors. */
export function selectBytes(input: t.Hash.Input): Uint8Array<ArrayBuffer> {
  if (Is.string(input)) return encoder.encode(input);
  if (!Is.uint8Array(input)) throw new TypeError('Expected a string or Uint8Array');

  const buffer: ArrayBuffer = bufferOf.call(input);
  try {
    // The ArrayBuffer getter brand-checks the backing, rejecting shared buffers.
    bufferLength.call(buffer);
    if (resizable?.call(buffer) === true) throw new TypeError('Resizable ArrayBuffer');
    // The constructor rejects detached buffers, including detached empty views.
    return new Uint8Array(buffer, offsetOf.call(input), lengthOf.call(input));
  } catch (cause) {
    throw new TypeError('Expected a fixed, attached ArrayBuffer', { cause });
  }
}
