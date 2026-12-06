import { Is as StdIs, type t } from './common.ts';

/**
 * Predicates over network address values.
 */
export const Is: t.NetIsLib = Object.freeze({
  privateIPv4(input) {
    if (!StdIs.str(input)) return false;
    const octets = input.split('.');
    if (octets.length !== 4 || !octets.every(isDecimalOctet)) return false;
    const [a, b] = octets.map(Number);
    return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
  },
});

/**
 * Helpers:
 */
function isDecimalOctet(text: string): boolean {
  if (text.length < 1 || text.length > 3 || /[^0-9]/.test(text)) return false;
  if (text.length > 1 && text.startsWith('0')) return false;
  return Number(text) <= 255;
}
