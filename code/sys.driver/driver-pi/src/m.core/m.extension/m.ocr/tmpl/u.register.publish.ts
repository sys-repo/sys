import type { CommandRunner, ExtensionApi, OcrPolicy } from './t.ts';
import { type BundleParams, type CompanionParams, type ExportParams, publishPdf, type PublishResult } from './u.publish.ts';
import type { Receipts } from './u.receipt.ts';
import { bundleParameters, companionParameters, pngParameters } from './u.schema.ts';

export function registerPublications(pi: ExtensionApi, policy: OcrPolicy, receipts: Receipts, command: CommandRunner) {
  if (!policy.publication?.writeRoots.length) return;
  pi.registerTool<ExportParams, PublishResult>({
    name: 'export_pdf_page_png', label: 'Export PDF Page PNG',
    description: 'Publish one numbered PNG. No source copy, bundle or Markdown.',
    promptSnippet: 'Save a requested page image without a bundle.',
    promptGuidelines: ['Use only when PNG export was requested; never overwrite an existing PNG.'],
    parameters: pngParameters,
    execute: (_id, params, signal, _update, ctx) => publishPdf({ kind: 'png', params }, ctx.cwd, policy, receipts, signal, command),
  });
  pi.registerTool<CompanionParams, PublishResult>({
    name: 'add_pdf_page_companion', label: 'Add PDF Page Companion',
    description: 'Add a missing PNG beside an existing transcription using only the bundled source.',
    promptSnippet: 'Retain a requested page image without replacing corrected Markdown.',
    promptGuidelines: ['Use only for the existing bundle. Do not re-extract or replace the Markdown.'],
    parameters: companionParameters,
    execute: (_id, params, signal, _update, ctx) => publishPdf({ kind: 'companion', params }, ctx.cwd, policy, receipts, signal, command),
  });
  if (!policy.publication.copy) return;
  pi.registerTool<BundleParams, PublishResult>({
    name: 'publish_pdf_bundle', label: 'Publish PDF Markdown Bundle',
    description: 'Publish an unchanged whole-source PDF, transcribed page Markdown and only requested PNG companions in a new bundle.',
    promptSnippet: 'Publish verified single-page readings as a fresh Markdown bundle.',
    promptGuidelines: [
      'Disclose the whole-source copy even for a partial selection. Clarify ambiguous copy intent first.',
      'Obtain a receipt with each single-page reading and return it unchanged with that page’s Markdown. A receipt is not evidence that an image reached you.',
      'Retain PNGs only when requested. Never merge, replace or resume a bundle.',
    ],
    parameters: bundleParameters,
    execute: (_id, params, signal, _update, ctx) => publishPdf({ kind: 'bundle', params }, ctx.cwd, policy, receipts, signal, command),
  });
}
