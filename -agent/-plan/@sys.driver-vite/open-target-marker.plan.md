@sys.driver-vite
open-target-marker.plan.md
- [x] ee33f10ce feat(cli): share the browser destination marker for service URLs
- [x] 28fc0db23 feat(driver-vite): mark the dev URL opened by the keyboard shortcut
- [x] d73ea1f98 refactor(cli): share terminal hyperlink test helpers
- [x] 47662b642 refactor(cli): move FakeSpinner and TerminalLink into separate folders with their types and tests
- [x] 921ef4cee test(cli): use TerminalLink in remaining terminal output specs
- [x] 511e08738 test: clarify ANSI stripping in log and perf tests

## What shipped

The cyan `⦿` means “this is what `o` opens,” not just “this URL is highlighted.” CLI owns the
presentation through `Cli.Fmt.ServiceUrl.destinationMarker()`. The mark spends three existing gutter
cells (glyph plus two spaces); ANSI bytes are accounted for separately. Cell still owns target
selection, and its clipping, height compaction, hyperlink boundaries, and size limits were
preserved.

Vite uses the resolved destination for both ready paints and keyboard dispatch. It marks only the
ready metadata URL when the gutter and URL fit; startup, raw output, and the `Local:` and `Network:`
log rows stay unmarked. The URL, arrow, and input/output columns are unchanged. The cyan `o` appears
in `open: o (browser)` at wide widths and `open: o` at compact widths; `q` stays neutral. No
Vite-to-Cell dependency or change to reporter selection, lazy binding, or opener behavior.

## Test helpers and diagnostic text

- The frozen `@sys/cli/testing` `TerminalLink` exposes `label(input, url)` and `prefix`. `label`
  reads a complete parameterless, ST-terminated OSC 8 link for the exact target and returns the
  original styled label. An absent or unterminated link returns `undefined`; an empty label returns
  `''`. Extract before stripping ANSI. Check the raw prefix when asserting no frames so stray
  closers fail.
- `FakeSpinner` and `TerminalLink` have colocated implementations, contracts, and tests. Their
  contracts are exposed via `@sys/cli/testing/t`, not production `@sys/cli/t`. The keyboard fixture
  moved under `m.testing/u/` without changing its public import.
- Thirteen more consumer specs adopted `TerminalLink`. Cell's ordered duplicate-target proof stays
  local, and the encoder, JSR-version, BEL width/wrap, and exact table-byte fixtures remain
  independent of the reader.
- The template log spec uses shared `stripAnsi` to assert two visible leading spaces. Vite's perf
  fixture keeps its private SGR-only filter under the name `stripSgr`; its regex is unchanged, so
  non-SGR controls remain in diagnostics. No shared stripping API was added.

## Verification and limits

- CLI formatter, service height/boundary, and type checks covered marker width, color, and unchanged
  service output. CLI helper/API/freeze and keyboard suites covered the testing export identities.
- Vite's injected-opener proof used requested port `1234`, numeric `Local:` port `1235`, a distinct
  `Network:` URL, and a later `Local:` line. First paint and redraw matched the exact opened URL;
  clipping, empty delimiters, and credential omission had separate cases. Vite's unit and dev suites
  passed. Manual PTY checks at 100 and 25 columns quit with `q`; no browser was opened.
- The consumer migration passed 18 suites / 260 steps, including independent OSC 8 fixtures. The
  post-migration scan found no remaining duplicate exact-target reader. Existing `require-await`
  lint diagnostics were on unchanged upgrade-spec code.
- The focused template-log and Vite perf reporting specs passed. The latter verifies rendering, not
  failure normalization directly; preservation follows from the unchanged regex and call sites.
  Formatting and diff checks passed. Standalone lint still flags that unchanged ESC regex with
  `no-control-regex`.
