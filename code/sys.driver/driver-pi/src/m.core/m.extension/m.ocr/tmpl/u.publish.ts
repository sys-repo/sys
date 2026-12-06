import { Is, lstat, Num, Path, sha256 } from './common.ts';
import type { CommandRunner, OcrPolicy } from './t.ts';
import { runBudgetedCommand, runDenoCommand } from './u.command.ts';
import { guardInput, parsePdfInfoPages } from './u.guard.ts';
import { renderPage } from './u.inspect.ts';
import { bundleContent, destination, protect, publishFile, publishTree, requireAbsent, resolveArg } from './u.publish.fs.ts';
import { checkWork, type Receipts, snapshotPdf } from './u.receipt.ts';
import { textBlock, toErrorMessage } from './u.result.ts';

export type BundleParams = {
  path: string; directory: string; copyWholeSource: boolean; selection: readonly number[];
  pages: readonly { page: number; receipt: string; markdown: string; keepPng?: boolean }[];
};
export type ExportParams = { path: string; page: number; directory: string };
export type CompanionParams = { bundle: string; page: number };
export type Request = { kind: 'bundle'; params: BundleParams } | { kind: 'png'; params: ExportParams } | { kind: 'companion'; params: CompanionParams };
export type PublishResult = { ok: boolean; message: string };
const MAX_PAGES = 1024;
const MAX_MARKDOWN_CHARS = 1_000_000;

export async function publishPdf(request: Request, cwd: string, policy: OcrPolicy, receipts: Receipts, cancel?: AbortSignal, command: CommandRunner = runDenoCommand) {
  const deadline = Date.now() + policy.pdf.timeoutMs;
  const timeout = AbortSignal.timeout(policy.pdf.timeoutMs);
  const signal = cancel ? AbortSignal.any([cancel, timeout]) : timeout;
  try {
    checkWork(deadline, signal);
    if (!policy.pdf.enabled || !policy.publication?.writeRoots.length) throw new Error('PDF publication is disabled.');
    // Process owns its execution timer; only caller cancellation goes to the child.
    const budget = { deadline, policy, signal: cancel, command, budgetName: 'PDF publication' };
    const input = resolveRequest(request, cwd, policy);
    const dir = await destination(policy, input.dir);
    if (input.kind === 'bundle') {
      protect(Path.join(dir, input.name), policy.publication.protectedRoots);
      await requireAbsent(Path.join(dir, input.name));
    }
    const source = await guardInput({ requested: input.path, cwd, policy });
    if (!source.ok) throw new Error(source.reason);
    protect(source.resolved, policy.publication.protectedRoots);
    const bytes = await snapshotPdf(source, deadline, signal);
    const work = { budget, dir, bytes, signal, protectedRoots: policy.publication.protectedRoots };
    const message = input.kind === 'bundle'
      ? await publishBundle(input, work, receipts)
      : await publishPng(input, work);
    return result(true, message);
  } catch (error) {
    return result(false, toErrorMessage(error));
  }
}

type Input = ReturnType<typeof resolveRequest>;
type Work = {
  budget: Parameters<typeof renderPage>[0];
  dir: string;
  bytes: Uint8Array;
  signal: AbortSignal;
  protectedRoots: readonly string[];
};

async function render(work: Work, page: number, remainingBytes?: number) {
  const output = await renderPage(work.budget, page, '-', work.bytes, { remainingBytes });
  if (!output.ok) throw new Error(output.reason);
  return output;
}

async function publishPng(input: Exclude<Input, { kind: 'bundle' }>, work: Work) {
  const { dir, signal, protectedRoots } = work;
  const { png, pages } = await render(work, input.page);
  const base = pageId(input.page, pages);
  const name = input.kind === 'png' ? `${base}.png` : `${base}.md.png`;
  if (input.kind === 'companion') {
    const md = await lstat(Path.join(dir, `${base}.md`));
    if (!md?.isFile || md.isSymlink) throw new Error('Missing regular Markdown transcription; no companion published.');
  }
  protect(Path.join(dir, name), protectedRoots);
  checkWork(work.budget.deadline, signal);
  await publishFile(dir, name, png, signal);
  return `Published only ${Path.join(dir, name)}.`;
}

async function publishBundle(input: Extract<Input, { kind: 'bundle' }>, work: Work, receipts: Receipts) {
  const { bytes, budget, signal } = work;
  const digest = sha256(bytes);
  for (const row of input.rows) {
    checkWork(budget.deadline, signal);
    if (!await receipts.accepts(row.receipt, digest, row.page)) {
      throw new Error(`Receipt mismatch on physical page ${row.page}; read it again before publishing.`);
    }
  }
  const info = await runBudgetedCommand({
    ...budget, label: 'pdfinfo', cmd: budget.policy.executables.pdfinfo, args: ['-'], stdin: bytes,
  });
  if (!info.ok) throw new Error(info.reason);
  const pages = parsePdfInfoPages(info.output.stdout);
  if (!pages || info.output.stdoutTruncated) throw new Error('Incomplete PDF metadata.');

  const content = bundleContent();
  content.append('source.pdf', bytes);
  const encoder = new TextEncoder();
  for (const row of input.rows) {
    checkWork(budget.deadline, signal);
    const path = `pages/${pageId(row.page, pages)}.md`;
    content.append(path, encoder.encode(row.markdown));
    if (!row.keepPng) continue;
    if (!content.remaining) throw new Error('No export capacity remains for a PNG companion.');
    const { png } = await render(work, row.page, content.remaining);
    content.append(`${path}.png`, png);
  }
  const cleanup = await publishTree(work.dir, input.name, content.entries, budget.deadline, signal);
  const selected = input.rows.map((r) => r.page).join(', ');
  const retained = input.rows.filter((r) => r.keepPng).map((r) => r.page).join(', ') || 'none';
  return `Published ${Path.join(work.dir, input.name)} with the whole source PDF. Physical pages: ${selected}. PNG companions: ${retained}.${cleanup}`;
}

function resolveRequest(request: Request, cwd: string, policy: OcrPolicy) {
  if (request.kind === 'companion') {
    const bundle = resolveArg(cwd, request.params.bundle);
    if (!bundle.toLowerCase().endsWith('.pdf.bundle')) throw new Error('Provide an existing .pdf.bundle directory.');
    const page = physical(request.params.page);
    return { kind: request.kind, page, dir: Path.join(bundle, 'pages'), path: Path.join(bundle, 'source.pdf') } as const;
  }
  const path = resolveArg(cwd, request.params.path);
  const dir = resolveArg(cwd, request.params.directory);
  if (request.kind === 'png') return { kind: request.kind, page: physical(request.params.page), path, dir } as const;
  const { copyWholeSource, selection, pages } = request.params;
  if (!policy.publication?.copy || copyWholeSource !== true) throw new Error('Bundle publication requires authority to copy the entire PDF.');
  if (!Is.array(selection) || !Is.array(pages) || !selection.length || selection.length > MAX_PAGES || selection.length !== pages.length) {
    throw new Error('Provide exactly one Markdown/receipt pair for each selected physical page.');
  }
  const pending = new Set(selection.map(physical));
  if (pending.size !== selection.length) throw new Error('Duplicate selected physical page.');
  const rows = pages.map(({ page, receipt, markdown, keepPng }) => {
    if (!pending.delete(page) || !Is.str(receipt) || !Is.str(markdown) || !markdown.length || markdown.length > MAX_MARKDOWN_CHARS ||
      (keepPng !== undefined && !Is.bool(keepPng))) throw new Error('Invalid, missing or duplicate transcription.');
    return { page, receipt, markdown, keepPng };
  });
  return { kind: request.kind, path, dir, name: `${Path.basename(path)}.bundle`, rows } as const;
}

function physical(page: number) {
  if (!Num.Is.safeInt(page) || page < 1 || page > 2147483647) throw new Error('Provide a positive physical page number.');
  return page;
}

function pageId(page: number, total: number) {
  if (page > total) throw new Error(`Physical page ${page} exceeds page count ${total}.`);
  return String(page).padStart(Math.max(4, String(total).length), '0');
}

function result(ok: boolean, message: string) {
  return { ...(ok ? {} : { isError: true as const }), content: [textBlock(message)], details: { ok, message } };
}
