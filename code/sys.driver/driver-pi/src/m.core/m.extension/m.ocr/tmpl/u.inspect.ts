import type {
  CommandRunner,
  OcrPolicy,
  ImageBlock,
  InspectPdfPageDetails,
  InspectPdfPageParams,
  OcrRunInput,
  TextBlock,
  ToolResult,
} from './t.ts';
import { runBudgetedCommand, runDenoCommand } from './u.command.ts';
import { guardExecutables, guardInput, parsePdfInfoPages } from './u.guard.ts';
import { textBlock, toErrorMessage } from './u.result.ts';
import { checkWork, type Receipts, snapshotReading } from './u.receipt.ts';

const MAX_EDGE = 4096;
const MAX_PNG_BYTES = 4 * 1024 * 1024;
const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;
const PNG_HEADER = [137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82];
const PNG_END = [0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130];

export async function inspectPdfPage(
  input: Pick<OcrRunInput, 'cwd' | 'policy' | 'command' | 'signal'> & {
    readonly params: InspectPdfPageParams;
    readonly acceptsImages: boolean;
    readonly receipts?: Receipts;
  },
): Promise<ToolResult<InspectPdfPageDetails, TextBlock | ImageBlock>> {
  const { params, policy, signal } = input;
  const { path, page } = params;
  const deadline = Date.now() + policy.pdf.timeoutMs;
  const fail = (reason: string): ToolResult<InspectPdfPageDetails, TextBlock> => ({
    isError: true,
    details: { ok: false, path, reason },
    content: [textBlock(`PDF page could not be inspected: ${reason}`)],
  });
  if (!policy.pdf.enabled) return fail('inspect_pdf_page is disabled by active profile policy.');
  if (signal?.aborted) return fail('inspect_pdf_page was cancelled.');
  if (!input.acceptsImages) return fail('The current model does not accept images.');
  if (!Number.isSafeInteger(page) || page < 1 || page > 2_147_483_647) {
    return fail('Provide one explicit, positive physical page number.');
  }

  const { pdfinfo, pdftoppm } = policy.executables;
  const executables = guardExecutables({ pdfinfo, pdftoppm });
  if (!executables.ok) return fail(executables.reason);
  const source = await guardInput({ requested: path, cwd: input.cwd, policy, tool: 'inspect_pdf_page' });
  if (!source.ok) return fail(source.reason);

  const budget = {
    deadline,
    policy,
    signal,
    command: input.command ?? runDenoCommand,
    budgetName: 'PDF inspection',
  };
  try {
    if (params.receipt && !input.receipts) return fail('Page receipts are unavailable.');
    const snapshot = params.receipt ? await snapshotReading(source, deadline, signal) : undefined;
    const result = await renderPage(budget, page, snapshot ? '-' : source.resolved, snapshot?.bytes, { attach: true });
    if (!result.ok) return fail(result.reason);
    const { png, size } = result;
    const content: (ImageBlock | TextBlock)[] = [{ type: 'image', mimeType: 'image/png', data: png.toBase64() }];
    if (snapshot && input.receipts) {
      const receipt = await input.receipts.issue(snapshot.digest, page, 'visual');
      content.push(textBlock(`Receipt: ${receipt}`));
    }
    checkWork(deadline, signal);
    return { content, details: { ok: true, page, ...size } };
  } catch (error) {
    return fail(toErrorMessage(error));
  }
}

type Budget = { deadline: number; policy: OcrPolicy; signal?: AbortSignal; command: CommandRunner; budgetName: string };

export async function renderPage(
  budget: Budget, page: number, path: string, stdin?: Uint8Array,
  options: { attach?: boolean; remainingBytes?: number } = {},
) {
  const maxBytes = Math.min(MAX_PNG_BYTES, options.remainingBytes ?? MAX_PNG_BYTES);
  const { policy, deadline, signal } = budget;
  const { pdfinfo, pdftoppm } = policy.executables;
  const fail = (reason: string) => ({ ok: false as const, reason });
  const selection = ['-f', String(page), '-l', String(page)];
  const info = await runBudgetedCommand({
    ...budget,
    label: 'pdfinfo',
    cmd: pdfinfo,
    args: [...selection, path],
    stdin,
  });
  if (!info.ok) return fail(info.reason);
  const pages = parsePdfInfoPages(info.output.stdout);
  if (pages === undefined || info.output.stdoutTruncated) {
    return fail('pdfinfo did not deliver complete page metadata.');
  }
  if (page > pages) return fail(`Physical page ${page} exceeds the PDF page count (${pages}).`);
  const edge = renderEdge(info.output.stdout, page, policy.pdf.dpi);
  if (edge === undefined) return fail(`Could not determine the size of physical page ${page}.`);
  if (edge > MAX_EDGE) {
    return fail(`Page exceeds the ${MAX_EDGE}-pixel inspection limit at the configured DPI.`);
  }
  // Leave one pixel for Poppler's device-coordinate rounding, even at the inclusive limit.
  const scale = Math.min(edge, MAX_EDGE - 1);

  // A positive scale bounds rasterization itself, not just the returned image. Match the
  // CropBox dimensions reported by pdfinfo. Omit the output prefix to stream PNG to stdout.
  const render = await runBudgetedCommand({
    ...budget,
    label: 'pdftoppm',
    cmd: pdftoppm,
    args: [...selection, '-cropbox', '-scale-to', String(scale), '-singlefile', '-png', path],
    stdin,
    binaryStdout: { maxBytes },
  });
  if (!render.ok) return fail(render.reason);
  if (signal?.aborted) return fail('inspect_pdf_page was cancelled.');
  if (Date.now() >= deadline) return fail('PDF inspection exceeded its timeout budget.');

  const png = render.output.stdoutBytes;
  if (!png || png.length > maxBytes) return fail('Missing or oversized PNG output.');
  if (options.attach && 4 * Math.ceil(png.length / 3) > MAX_ATTACHMENT_BYTES) {
    return fail(`PNG would exceed the ${MAX_ATTACHMENT_BYTES}-byte attachment limit.`);
  }
  const size = pngSize(png);
  if (!size) return fail('Poppler did not deliver a complete, bounded PNG.');
  return { ok: true as const, png, size, pages };
}

function renderEdge(stdout: string, page: number, dpi: number) {
  const sizes = [...stdout.matchAll(/^Page[ \t]+(?:(\d+)[ \t]+)?size:[ \t]+(\d+(?:\.\d+)?)[ \t]+x[ \t]+(\d+(?:\.\d+)?)[ \t]+pts\b/gm)];
  if (sizes.length !== 1) return undefined;
  const [, number, w, h] = sizes[0];
  if (number === undefined ? page !== 1 : Number(number) !== page) return undefined;
  const width = Number(w);
  const height = Number(h);
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return undefined;
  }
  return Math.ceil(Math.max(width, height) * dpi / 72);
}

function pngSize(bytes: Uint8Array) {
  if (bytes.length < 33 + PNG_END.length) return undefined;
  if (!PNG_HEADER.every((byte, i) => bytes[i] === byte)) return undefined;
  if (!PNG_END.every((byte, i) => bytes[bytes.length - PNG_END.length + i] === byte)) {
    return undefined;
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const width = view.getUint32(16);
  const height = view.getUint32(20);
  if (width < 1 || height < 1 || width > MAX_EDGE || height > MAX_EDGE) return undefined;
  return { width, height };
}
