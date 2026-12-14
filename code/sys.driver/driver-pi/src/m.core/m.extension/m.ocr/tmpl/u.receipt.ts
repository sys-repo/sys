import { sha256, SignEd25519, snapshotFile } from './common.ts';
import { SOURCE_BYTES } from './u.command.ts';
import type { GuardResult } from './t.ts';

type Source = Extract<GuardResult, { ok: true }>;
export type Reading = 'visual' | 'ocr';
export type Receipts = ReturnType<typeof createReceipts>;

export function checkWork(deadline: number, signal?: AbortSignal) {
  signal?.throwIfAborted();
  if (Date.now() >= deadline) throw new Error('PDF operation exceeded its timeout budget.');
}

export async function snapshotPdf(source: Source, deadline: number, signal?: AbortSignal) {
  checkWork(deadline, signal);
  const { bytes } = await snapshotFile({
    root: source.root, path: source.resolved, maxBytes: SOURCE_BYTES,
    timeout: Math.max(0, deadline - Date.now()), until: signal,
  });
  checkWork(deadline, signal);
  return bytes;
}

export async function snapshotReading(source: Source, deadline: number, signal?: AbortSignal) {
  const bytes = await snapshotPdf(source, deadline, signal);
  const digest = sha256(bytes);
  checkWork(deadline, signal);
  return { bytes, digest };
}

/** No key or receipt registry escapes this registration. A token identifies bytes, not a correct reading. */
export function createReceipts() {
  let key: ReturnType<typeof SignEd25519.generateKeyPair> | undefined;
  const encoder = new TextEncoder();
  const message = (digest: string, page: number, mode: Reading) => `pdf1.${digest}.${page}.${mode}`;
  return {
    async issue(digest: string, page: number, mode: Reading) {
      key ??= SignEd25519.generateKeyPair({ extractable: false });
      const payload = message(digest, page, mode);
      const { privateKey } = await key;
      const sig = await SignEd25519.sign({ privateKey, bytes: encoder.encode(payload) });
      return `${payload}.${sig.toBase64()}`;
    },
    async accepts(token: string, digest: string, page: number) {
      if (!key || token.length > 220) return false;
      const parts = token.split('.');
      const mode = parts[3];
      if (parts.length !== 5 || (mode !== 'visual' && mode !== 'ocr')) return false;
      const payload = message(digest, page, mode);
      if (!token.startsWith(`${payload}.`) || !/^[A-Za-z0-9+/]{86}==$/.test(parts[4])) return false;
      const signature = Uint8Array.fromBase64(parts[4]);
      if (signature.toBase64() !== parts[4]) return false;
      const { publicKey } = await key;
      return await SignEd25519.verify({ publicKey, bytes: encoder.encode(payload), signature });
    },
  };
}
