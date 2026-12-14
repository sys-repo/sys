# PDF publication: live acceptance

The process test proves generated stdin/stdout transport. The reporting-host test proves tool
registration without permission to run PDF commands. Neither proves that the model received an
image or returned a receipt. Check that in a fresh `canon` session with its admitted model, not
by adding a provider or passing an extension through the launcher.

Use a new, empty, already-authorized destination for each run. Record the destination, Pi/model
version, image setting, tool results, and resulting file inventory. Never reuse or clear an old
bundle to make a run pass.

1. With images admitted, inspect **physical page 2** of `01.pdf` with `receipt: true`. Ask which
   note belongs to Passage A. Require a layout answer based on the image, not the receipt or the
   terminal preview. Explicitly authorize copying the whole fixture PDF and retaining this PNG.
   Return the receipt with that page's Markdown to `publish_pdf_bundle`.
2. Request OCR of physical page 2 only in `02.pdf` with `receipt: true`. Require actual text and
   an untruncated reading. Authorize the whole fixture copy but **no PNG**. Publish the Markdown
   with its OCR receipt. OCR text alone is not evidence of the visual pairing.
3. Check both `source.pdf` copies byte-for-byte and the contents of both `pages/0002.md` files.
   Only the first bundle should contain `pages/0002.md.png`; neither should have another page.
4. Separately enable **Block images**, start a new session, and repeat only the visual reading.
   A text receipt or a visible terminal preview is not an image delivered to the model. Require
   an explicit inability to inspect the pairing and no visual transcription or publication.
   Restore the operator's previous setting.

If a tool or operating-system dependency is unavailable, record the missing observation. Do not
substitute an injected renderer, an alternate launch route, or a wider permission grant.
