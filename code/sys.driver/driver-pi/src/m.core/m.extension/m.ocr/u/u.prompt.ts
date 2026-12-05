import { Str, type t } from '../common.ts';
import { toolNames } from './u.policy.ts';

/**
 * Advertise exactly the admitted tools, in registration order.
 */
export function toPromptArgs(policy: t.PiOcrExtension.Extension.Policy) {
  const prompts = {
    inspect_pdf_page: inspectionPrompt,
    ocr_pdf: formatPrompt,
    export_pdf_page_png: () => '# Runtime Tool Contract: export_pdf_page_png\nPublish only the requested numbered PNG in an authorized existing directory. No PDF is copied.',
    add_pdf_page_companion: () => '# Runtime Tool Contract: add_pdf_page_companion\nRender only from the bundled source.pdf; add a requested missing PNG beside its Markdown without replacing either.',
    publish_pdf_bundle: () => Str.dedent(`
      # Runtime Tool Contract: publish_pdf_bundle
      State that even a partial extraction copies the whole PDF. Clarify ambiguous copy authority before calling.
      Read each selected physical page with receipt: true. For OCR set both range endpoints to that page.
      Return each receipt unchanged with its Markdown. A receipt does not prove image delivery or a correct reading.
      Publish a fresh bundle only. Omit keepPng unless retention was requested; never overwrite corrected work.
    `).trim(),
  };
  const contracts = toolNames(policy).map((name) => prompts[name](policy));
  if (contracts.length === 0) return [] as const;
  return ['--append-system-prompt', contracts.join('\n\n')] as const;
}

function inspectionPrompt(policy: t.PiOcrExtension.Policy.Resolved) {
  return Str.dedent(`
    # Runtime Tool Contract: inspect_pdf_page

    - Use inspect_pdf_page directly when an answer depends on the layout of a PDF page. No failed OCR attempt is needed.
    - Pass a readable regular PDF and one explicit, one-based physical page number, not a printed page label. Sandbox path and symlink restrictions apply.
    - This tool returns one bounded image, not a path, PNG export, or other project file. The inspection timeout is ${policy.pdf.timeoutMs}ms.
    - If Pi reports that image reading is disabled, the model lacks image input, or no image reaches you, report that the visual relationship could not be inspected. Do not guess or use the shell to render it.
  `).trim();
}

/**
 * Helpers:
 */
function formatPrompt(policy: t.PiOcrExtension.Policy.Resolved) {
  return Str.dedent(
    `
    # Runtime Tool Contract: ocr_pdf

    The launcher has enabled the wrapper-owned \`ocr_pdf\` tool for optical character recognition (OCR).

    Available additional tool:
    - ocr_pdf: Extract text from scanned or image-based PDF pages through optical character recognition (OCR). No shell commands.

    How to use:
    - Use \`ocr_pdf\` when a PDF's usable text is unavailable, empty, or clearly scanned/image-based.
    - Provide the exact PDF path; use the narrowest page range that can answer the task.
    - Treat OCR output as lossy evidence, not authoritative source text.
    - If output is truncated, say so before relying on missing text.

    Rules:
    - Do not use \`ocr_pdf\` as a general PDF parser, summarizer, or embedded-text extractor.
    - Bash is not an OCR fallback. Do not use \`bash\`, \`pdfinfo\`, \`pdftoppm\`, \`tesseract\`, shell redirection, heredocs, or ad hoc scripts for OCR.
    - If asked to OCR and the callable \`ocr_pdf\` tool is unavailable, STOP and report a launcher/tooling fault. Do not fall back to \`bash\`.
    - If OCR dependencies are missing, report the missing dependency and the launcher-provided install command.
    - The PDF source must exist inside a readable sandbox root.
    - The source must be a regular \`.pdf\` file, not a directory or symlink.
    - Page range, language, DPI, timeout, and output size are bounded by active profile policy.
    - Active OCR policy: languages ${
      policy.pdf.languages.join(', ')
    }, default language ${policy.pdf.defaultLanguage}, ${policy.pdf.dpi} DPI, max ${policy.pdf.maxPages} pages, max ${policy.pdf.maxChars} emitted characters, timeout ${policy.pdf.timeoutMs}ms.
    - OCR output may be truncated when it exceeds policy limits; report truncation explicitly.
    - OCR is lossy; report uncertainty when text quality appears poor.
    - The tool refuses protected control/runtime paths.
    `,
  ).trim();
}
