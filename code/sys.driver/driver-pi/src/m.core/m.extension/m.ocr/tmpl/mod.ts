import type {
  CommandRunner,
  ExtensionApi,
  ImageBlock,
  InspectPdfPageDetails,
  InspectPdfPageParams,
  OcrPdfDetails,
  OcrPdfParams,
  OcrPolicy,
  OcrRunInput,
  OcrRunTestInput,
  TextBlock,
} from './t.ts';
import { registerPublications } from './u.register.publish.ts';
import { createReceipts } from './u.receipt.ts';
import { runDenoCommand } from './u.command.ts';
import { guardInput, parsePdfInfoPages, resolvePageRange } from './u.guard.ts';
import { inspectPdfPage } from './u.inspect.ts';
import { runOcrPdfWithCommand } from './u.run.ts';
import { inspectPdfPageParameters, ocrPdfParameters } from './u.schema.ts';

declare const __OCR_POLICY__: OcrPolicy;
const POLICY: OcrPolicy = __OCR_POLICY__;

export default function ocr(pi: ExtensionApi) {
  register(pi, runDenoCommand);
}

function register(pi: ExtensionApi, command: CommandRunner) {
  if (!POLICY.pdf.enabled) return;
  const receipts = createReceipts();

  pi.registerTool<InspectPdfPageParams, InspectPdfPageDetails, ImageBlock | TextBlock>({
    name: 'inspect_pdf_page',
    label: 'Inspect PDF Page',
    description: 'View one physical PDF page as a bounded image without saving a file.',
    promptSnippet: 'Inspect the layout of one readable PDF page as an image.',
    promptGuidelines: [
      'When a PDF answer depends on layout, use inspect_pdf_page directly; OCR need not fail first.',
      'Provide the exact PDF path and one explicit physical page (1-based, not a printed label).',
      'If the page image is unavailable or blocked, report that you could not inspect the layout. Do not infer visual relationships or fall back to shell commands.',
    ],
    parameters: inspectPdfPageParameters,

    async execute(_toolCallId, params, signal, _onUpdate, ctx) {
      return await inspectPdfPage({
        params,
        cwd: ctx.cwd,
        acceptsImages: ctx.model?.input.includes('image') === true,
        command,
        receipts,
        policy: POLICY,
        signal,
      });
    },
  });

  registerPublications(pi, POLICY, receipts, command);
  if (!POLICY.executables.tesseract) return;
  pi.registerTool<OcrPdfParams, OcrPdfDetails>({
    name: 'ocr_pdf',
    label: 'OCR PDF',
    description:
      'Extract text from scanned or image-based PDF pages through optical character recognition (OCR). No shell commands.',
    promptSnippet: 'Extract OCR text from a readable PDF through the wrapper-owned ocr_pdf tool.',
    promptGuidelines: [
      'Use ocr_pdf only when a PDF is scanned/image-based or usable embedded text is unavailable.',
      'Provide the exact PDF path and the narrowest page range that can answer the task.',
      'Do not use ocr_pdf as a general PDF parser, summarizer, or embedded-text extractor.',
      'Do not invoke bash, pdfinfo, pdftoppm, tesseract, shell redirection, heredocs, or ad hoc scripts for OCR.',
      'OCR is lossy and may be truncated by active profile policy; report uncertainty and truncation explicitly.',
    ],
    parameters: ocrPdfParameters,

    async execute(_toolCallId, params, signal, _onUpdate, ctx) {
      return await runOcrPdfWithCommand({
        params,
        cwd: ctx.cwd,
        policy: POLICY,
        command,
        receipts,
        signal,
      });
    },
  });
}

export const __ocrPdfTest = {
  guardInput: (input: Parameters<typeof guardInput>[0] & { readonly policy?: OcrPolicy }) => {
    return guardInput({ ...input, policy: input.policy ?? POLICY });
  },
  parsePdfInfoPages,
  resolvePageRange,
  runOcrPdfWithCommand: (input: OcrRunTestInput) => {
    return runOcrPdfWithCommand({ ...input, policy: input.policy ?? POLICY } as OcrRunInput);
  },
  inspectPdfPage,
  register,
  runDenoCommand,
} as const;
