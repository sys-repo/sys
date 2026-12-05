@sys.driver-pi
pdf-page-bundle.plan.md
- [x] 725e7e060 feat(driver-pi): expose bounded PDF page rendering for visual inspection
- [x] 186171b2b feat(process): support bounded stdin in command capture
- [x] f627800ee feat(driver-pi): publish page Markdown bundles with optional PNG companions
- [x] c0ab1e12d docs(driver-pi): guide page transcription and selective image retention

## Need

A speech draft pairs passages with margin notes in a table. Recognizing every word is not enough if the reader cannot tell which note belongs to which passage. Pi should be able to look at the page, record its reading as Markdown, and keep a visual reference beside the text when asked. The operator should not have to run Poppler and relay a temporary path.

The reported session said the PDF read produced no usable text. Without its tool trace we cannot
say OCR ran, failed, or was skipped. The original driver could render a private PNG for Tesseract,
return text, and clean up the temporary directory, but could not return the image or publish files.
Those capabilities remain distinct: enabling OCR does not grant a writable destination or copy
permission.

## The artifact

```text
myfile.pdf.bundle/
  source.pdf
  pages/
    0001.md
    0002.md
    0002.md.png
    0003.md
```

A Markdown extraction produces a bundle with `source.pdf` (an unchanged copy) and one `.md` per extracted page. The original stays in place. `0002` is the one-based physical page, not its printed label or its position within a selection. Use the same width for the whole document (at least four digits), so extracting physical page 12 alone still yields `0012.md` for this example.

The Markdown is the primary reading copy. `0002.md.png` accompanies `0002.md` but is rendered from page 2 of `source.pdf`, never from Markdown. A missing PNG means no image was retained, not that the extraction is incomplete or that Pi never inspected the page. A missing `.md` means that page was not transcribed. Record an inspected blank as “No visible text”; mark unreadable passages locally rather than treating them as blank. No master `index.md`, backlinks, or manifest is required. A continuous reading edition is outside this plan.

## Requests and their effects

For a 40-page `programme.pdf`:

| Request | Result |
| --- | --- |
| Look at page 12 | Deliver physical page 12 as a bounded image to the model. No export, source copy, or project write. |
| Save page 12 as a PNG in `exports/` | Create only `exports/0012.png` in the authorized destination. No PDF, Markdown, or bundle. Refuse an occupied name. |
| Extract this PDF to Markdown | Publish `programme.pdf.bundle/source.pdf` and `pages/0001.md` through `pages/0040.md`. No PNGs by default, even if visual inspection helped with page 12. |
| Extract it and keep the images too | Include a `.md.png` companion for each requested page. The request is sufficient; do not ask again. |
| Keep the image for page 12 of this extraction | Render physical page 12 from the bundle's own `source.pdf` and add only `pages/0012.md.png` beside the existing `0012.md`. Preserve any edits to the Markdown. |

Image retention is a choice in the conversation, not a profile setting or a required question on every extraction. Finish simple pages quietly. When a visual reference would help, make a specific offer: “Page 12 uses margin notes. Keep its image beside the Markdown for comparison?” Leave the PNG absent unless requested.

A bundle includes the **whole source PDF**, even for a partial transcription. State that before copying. A request for just a shareable page does not authorize copying the other 39 pages; clarify if whole-source intent is ambiguous. A loose PNG export remains separate from a bundle companion.

## Inspection: first delivery

Use the existing `tools.ocr.pdf.enabled` switch for both text OCR and visual inspection. An already-enabled profile needs no YAML change on its first launch with the updated driver. If the switch is false or omitted, advertise neither operation. Verify both launch cases. There is no separate profile opt-in for inspection; permission to keep a PNG comes from the request. Neither changes image-input restrictions or filesystem grants.

Keep `ocr_pdf` text-only. When the answer depends on layout, Pi should choose visual inspection directly, without requiring a failed OCR attempt or a separate user request for a PNG. Only the inspection call returns a page image. The visual operation takes a readable regular PDF and one explicit, one-based physical page number, not an open-ended OCR range. Preflight the required Poppler executables independently of Tesseract and its languages. Use launcher-resolved executables, existing source protections, and no shell. If a readable PNG is already supplied, inspect it directly.

Return image content, not a scratch path or terminal preview. If image input is blocked or the model does not support it, report that the visual relationship could not be inspected. Do not invent a pairing or hand the user a render script.

Bound dimensions before rasterization, PNG bytes during production, and attachment bytes before encoding. A stdout text cap does not constrain an image written to disk. Carry one deadline and cancellation signal across expensive steps; release owned scratch on every exit.

Proof: use two non-sensitive PDFs with identical words and different leader lines. Request the same physical page (with a different printed page label). Verify exactly one render, image content in the model-bound message, and no project files. In a live image-capable session the reported association should change with the lines. Verify that blocked images do not yield a claimed reading. Separately test denied inputs, out-of-range pages, oversize images, byte limits, cancellation, timeout, and unchanged OCR behavior. A mocked renderer that writes no PNG cannot prove image delivery.

**Manual visual acceptance: PASS.** On the local driver worktree with the `canon` profile, Pi 1.7.0 called `inspect_pdf_page` for physical page 2 (printed “9”) of the fixtures in `code/sys.driver/driver-pi/-scripts/-test.external/pdf/`. With image input enabled, Pi answered Passage A → Note X for `01.pdf` (straight lines) and Passage A → Note Y for `02.pdf` (crossed lines). With **Block images** enabled for `02.pdf`, the terminal still showed the page, but Pi reported “Image reading is disabled” and named no note. These observations verify the visible behavior, not subprocess limits or filesystem effects.

## Process prerequisite: bounded byte input

Extend `Process.capture` in `@sys/process`, not Pi's local runner or `Process.spawn`. Accept optional
`stdin: { bytes: Uint8Array; maxBytes: number }`: validate the cap and copy the bounded input before
spawning, write it without a shell, then close stdin to deliver EOF. Omitted input still uses null
stdin. Expose neither a child handle nor a writer. The command runs with its existing authority.

Add an opt-in stdout overflow policy for the PDF adapter: the exact byte cap succeeds; the first
extra byte stops the producer and returns a distinct overflow result, never successful binary output.
Preserve the existing truncate-and-drain default. In the bounded-input and stop-on-overflow modes,
keep the execution deadline and cancellation live until the child status and all owned pipes settle.
Child exit alone proves neither EOF nor a completed stdin write. Surface input or cleanup failures
without turning an incomplete transfer into success; bounded cleanup may outlast the work deadline.
Keep existing callers' behavior. The publication item adopts the new mode and removes duplicate
subprocess ownership from the generated extension; PDF limits, digest checks and result mapping
remain in the driver. No PDF feature changes in the process commit.

**Native API approval:** Canon requires explicit human permission for the new use of
`Deno.Command` with `stdin: 'piped'` and `Deno.ChildProcess.stdin` in `@sys/process`. The maintainer
must approve that exact use at that owner boundary before it is written. Permission to plan the work
or permission scoped to the PDF runner does not transfer. Without approval, do not write the native
adapter or route around the owner. No profile, permission preset, or runtime grant needs expansion.

**Owner proof:** Use the existing process suite (`deno task --cwd code/sys/process test:unit`).
Independently check an exact byte round trip and EOF with a real child, exact and exceeded input
bounds (over cap never spawns), caller mutation after admission, a child that closes stdin early,
cancellation or timeout against a blocked writer, child exit before output EOF, and exact-limit
stdout versus overflow termination. Preserve default null stdin and truncate-and-drain behavior.
Use injected streams for deterministic failure ordering and a real child for lifecycle settlement;
assert outcomes and cleanup, not just elapsed time.

## Publication: fresh extraction, additive companions

Refuse to publish an extraction at an occupied bundle name, even if apparently empty. Choose a new destination; do not merge, resume, or regenerate in place. Adding a requested missing PNG beside an existing transcription is a different operation: use only the bundled PDF, require an authorized destination, and never replace an existing file. It does not regenerate the extraction or change its Markdown.

### Bind a transcription to bytes, not a temporary path

A reading call and a later publication call may take separate snapshots. They must agree on the SHA-256 digest of the **entire PDF**. No private path, staged directory, open file, or cleanup obligation passes through the conversation.

1. **Read one physical page for transcription.** After source admission, take one bounded, call-owned byte snapshot. Hash those bytes and feed those same bytes to both Poppler metadata and render operations; do not hash the input and then reopen its pathname for rendering. Visual inspection uses pipes, not a project or scratch PDF. For OCR, keep text-only delivery and use only the existing call-owned OCR scratch for the rendered page. Ordinary inspection and existing OCR range calls need not request a receipt.
2. **Return a receipt with the page result.** Include a short, machine-copyable receipt in model-visible content, not just host `details`. Bind the full digest, one-based physical page, and reading mode to a driver-issued token (e.g. a MAC with a per-extension-instance memory-only key). No per-page registry or durable secret. Issue it only for a complete single-page result, never on cancellation, failed capture, or truncated OCR. A receipt identifies the source used by the driver; it does not prove the model saw an image, that a page was blank, that Markdown is correct, or that a copy was authorized. Image blocking remains authoritative.
3. **Publish once.** Given the requested physical pages and one Markdown/receipt pair per page, first admit the destination and whole-source copy. Re-admit and snapshot the PDF once. Verify every receipt's authenticity, digest and page against this snapshot and selection; reject missing, duplicate, mixed, altered, or stale receipts. On mismatch publish nothing and request a new reading. Use those verified bytes for `source.pdf` and every requested render; never copy from the external path after checking its digest. Meter the source, UTF-8 Markdown and retained PNGs against a finite aggregate export budget before promotion. Discard an unpublished stage on error or cancellation; report cleanup separately from publication. Restart invalidates receipts, not previously published bundles.

**Permission and implementation boundary.** `resolveRun` supplies `resolveExtensions` with the sandbox filesystem policy separately from OCR preflight. Publication uses the launcher-resolved writable directories and copy switch; it does not infer them from OCR enablement, widen exact-file grants to parent directories, enable ZIP, or change profile YAML or child permissions. A denied whole-source copy refuses a bundle even when PNG-only export to that destination is authorized. Publication fails closed where a safe source snapshot or destination cannot be admitted under the existing grants.

The ZIP reader's `Snapshot.file` demonstrates a stable, capped read beneath an admitted directory. `Hash.sha256` accepts owned bytes. Use `Process.capture` from the preceding item for receipt-mode stdin and bounded PNG stdout. Keep the generated extension self-contained; bundle the needed primitives rather than relying on ambient imports or a shell. For fresh directories, use the Rooted stage/lease/promotion contract under an admitted writable directory, as in cooperative ZIP extraction. Directory race protection covers cooperating writers only. For a loose PNG or a missing companion, use Rooted's no-replace `File.publish`; never stage or replace the existing bundle. No private stage remains open waiting for the model.

**Implementation proof requirements:**

- Read physical page 2 by each route (visual and OCR). Replace the input at the same path before publication, including a same-length replacement: both old receipts must yield **no bundle**. With unchanged bytes, verify the published source byte-for-byte and the page association. Mutate the external path after the publication snapshot: neither the source copy nor its companion may switch versions.
- In a generated host, prove the real Poppler tools consume the bounded input bytes, the model can return the receipt, and publication accepts the untouched receipt. Reject an edited page/digest, duplicate or absent page, another extension instance's token, and a truncated OCR result. A blocked image plus a text receipt must not be reported as a visual reading.
- With the existing profile grants, cover a permitted destination, read-only and protected destinations, disabled copy, exact-file grants, and disabled PDF tools. Keep ordinary visual inspection write-free. Exercise source/aggregate caps, an interrupted or blocked input pipe, and cancellation before promotion. Check the destination inventory and cleanup outcome, not just an error string.

Proof: compare the exact inventories for inspection alone, a loose PNG, default Markdown extraction, and selective or all-page image retention. Verify the source bytes. Correct `0012.md`, then insert a cover in the external input. A second extraction to the old name must leave every byte untouched. Adding the missing `0012.md.png` must show page 12 of the bundled source, not the shifted page in the external input; all previous files must remain byte-identical. Repeat the add against the occupied PNG: refuse without replacement. Cancel a fresh extraction after one page, deny copy authority, or occupy the target just before publication: no partial bundle or replaced target.

**Manual publication acceptance: PASS.** In the normal `canon` profile, Pi read physical page 2 of `01.pdf` visually and published it with Markdown and a PNG. The Markdown and PNG agreed on Passage A → Note X. Pi read physical page 2 of `02.pdf` via OCR and published Markdown without a PNG or a claimed visual pairing. Both bundles contained only the expected files, and `cmp` confirmed both whole-source copies were byte-identical. With **Block images** on in a fresh conversation, Pi reported that no image reached it and did not claim a pairing despite the terminal preview. The operator restored the setting. The prepared PDF artifact matched a fresh build.

## Transcription: record what each page shows

Example: `0012.md` can record `Printed 9, bottom row: “Seed trays”; margin: “Move indoors …”`. If physical page 13 was also inspected, `0013.md` can record `Printed 10, top margin: “… before frost”; apparent continuation of “Seed trays” on physical 12; quantity: [illegible]`. If page 13 was not inspected, note that limit on page 12 instead of completing the sentence. A reader must be able to check the pixels and correct either note without regenerating an image.

**Help verification: PASS.** `prep:help` regenerated the shipped help without rebuilding PDF or ZIP
runtime artifacts. The driver help and DSL suites passed 15 steps against that bundle, covering
chapter loading, terminal output, and skill Markdown rendering. The authored chapter passed the
100-column check.
