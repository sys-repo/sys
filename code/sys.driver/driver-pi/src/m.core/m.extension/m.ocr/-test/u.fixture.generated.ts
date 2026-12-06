import { Path, type t } from '../common.ts';

export type { CommandInput as OcrCommandInput } from '../tmpl/t.ts';

export type RegisteredTool = { readonly name: string };

type GeneratedOcrTestModule = typeof import('../tmpl/mod.ts');

export function commandCaps() {
  return { maxStdoutBytes: 64_000, maxStderrBytes: 64_000 };
}

export function ocrExecutables(): t.PiOcrExtension.Dependency.Executables {
  return {
    pdfinfo: '/ocr/bin/pdfinfo' as t.StringPath,
    pdftoppm: '/ocr/bin/pdftoppm' as t.StringPath,
    tesseract: '/ocr/bin/tesseract' as t.StringPath,
  };
}

/** Process owns stream failure ordering. The driver interprets this terminal capture result. */
export function interruptedStdout(prefix: Uint8Array) {
  const error = new Error('Interrupted stdout.');
  return {
    outcome: 'failed', code: 0, success: false, signal: null,
    status: { code: 0, success: true, signal: null },
    stdout: prefix, stderr: new Uint8Array(), text: { stdout: new TextDecoder().decode(prefix), stderr: '' },
    stdoutTruncated: false, stderrTruncated: false,
    termination: { reason: 'failure', actions: [], forceTimedOut: false },
    failures: [{ phases: ['stdout:read'], error }], error,
  } as const;
}

export async function importGenerated(path: t.StringPath): Promise<GeneratedOcrTestModule> {
  const url = Path.toFileUrl(path);
  url.search = `v=${Date.now()}.${Math.random()}`;
  return await import(url.href) as GeneratedOcrTestModule;
}
