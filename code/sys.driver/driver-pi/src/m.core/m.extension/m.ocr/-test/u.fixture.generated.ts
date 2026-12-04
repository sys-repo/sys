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

/** A successful process exit with a pipe that fails after delivering its prefix. */
export function interruptedStdout(prefix: Uint8Array) {
  let delivered = false;
  return {
    stdout: new ReadableStream<Uint8Array>({
      pull(controller) {
        if (delivered) controller.error(new Error('Interrupted stdout.'));
        else {
          controller.enqueue(prefix);
          delivered = true;
        }
      },
    }),
    stderr: new ReadableStream<Uint8Array>({ start: (controller) => controller.close() }),
    status: Promise.resolve({ code: 0 }),
    kill() {
      throw new Error('Unexpected termination.');
    },
  };
}

export async function importGenerated(path: t.StringPath): Promise<GeneratedOcrTestModule> {
  const url = Path.toFileUrl(path);
  url.search = `v=${Date.now()}.${Math.random()}`;
  return await import(url.href) as GeneratedOcrTestModule;
}
