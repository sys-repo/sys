# DOCS/WRITING 
Review this documentation against canon with Tuftean restraint and Pirsig’s standard of Quality: durable usefulness, not surface polish.
Are the claims accurate and earned? Does it convey purpose, boundaries, choices, and consequences—not merely narrate implementation? Can humans and agents quickly understand what matters and act correctly?
Verify claims against source. Flag misleading promises, missing context, repetition, and misplaced detail. Preserve essential caveats. Seek the fewest words that remain genuinely helpful—not brevity at the expense of understanding.
Give an honest verdict and prioritized, concrete findings. Review only; no edits. Provide model/thinking-level you want to apply findings.



canon-architecture
progressive-disclosure.plan.md
- [x] bcbc25f docs(canon): capture behavioral cases for progressive disclosure
- [x] 6254688 docs(skills): rename JSR documentation skill and retire workspace upgrade guidance
- [x] aa88904 docs(git): retire the stash skill and checkpoint protocol
- [x] 0f44009 docs(skills): retire redundant sys-canon entrypoint
- [ ] docs(skills): clarify specialist workflows and portable bootstrap
- [ ] docs(canon): separate enduring principles from operating detail
- [ ] docs(canon): map mandatory protocols to decision points
- [ ] docs(canon): replace exhaustive traversal with verified decision routing
- [ ] docs(canon): separate plan reconciliation from Git and commit guidance
- [ ] docs(canon): retire redundant guidance and simplify the startup receipt



@sys.ui-dev.harness
remove-specimen-state.plan.md
- [x] 17777b792 refactor(ui-dev)!: remove harness-owned specimen state
- [x] 24b5aec5c fix(driver-vite): preserve relative imports in virtual module URLs



@sys.ui-dev.harness
dev-harness-maintenance.plan.md
- [x] 88b65e5be feat(ui-dev): reveal the narrow harness debug panel from the right edge
- [x] be3c6d436 fix(ui-dev): preserve natural debug row heights
- [x] 33c7ab0b9 fix(ui-dev): replace CMD+Escape with CMD+Shift+Enter for DevHarness up-navigation
- [x] de5d1ba2d refactor(ui-dev): align DevHarness UI filenames with @sys/tmpl


@sys.ui-components
keyvalue-row-copy.plan.md
- [x] 3c0adadc4 refactor(ui-components)!: make Buttons.Copy feedback opt-in and composable
- [x] 6a21e01fc feat(ui-components): expose Buttons.Copy.Glyph for composed controls
- [x] 54a043f77 feat(KeyValue): offer an opt-in Copy action on a row
- [x] 6339b5530 feat(KeyValue): activate row Copy by keyboard and preserve value alignment
- [x] 88600d77c fix(KeyValue): keep row Copy buttons out of the Tab order
- [x] 22090caf0 fix(KeyValue): repaint the Copy gutter when keyboard focus leaves
- [x] 724249762 fix(ui-components): show a standalone green tick when Copy succeeds
- [x] 35f7d8bb2 fix(Anchor): keep truncated link underlines visible in WebKit
- [x] 921371baa fix(Anchor): make enabled links consistently reachable by keyboard
- [x] 82a0f6f57 refactor(KeyValue)!: remove virtual key and value cursor lanes
- [x] b4f2bb2e2 fix(KeyValue): keep row navigation in step with focused controls
- [x] 77f81f118 refactor(ui-dom): share scoped active-element resolution
- [x] bafc597cb refactor(ui-dom): organize module tests into scoped suites
- [x] e790a4fd9 refactor(testing): extract shared browser-proof orchestration into @sys/testing/server
- [x] 40202a5dc refactor(testing): organize Browser modules and utilities
- [x] GATE Human approval to read Deno.args and set Deno.exitCode inside Process.main only
- [x] 374ced408 feat(process): connect task entry points to process arguments and exit status
- [x] 73fd855bb refactor(testing): simplify browser proof tasks with scoped scripts
- [x] 5273b1cf3 refactor(workspace): adopt Process.main across task entry points





@sys.ui-components
event-view.plan.md
- [x] e139fc230 chore(ui-components): scaffold EventView with the @sys/tmpl UI template
- [x] a1b2b1574 refactor(ui-components): route specimen Dev controls through the UI test barrel
- [x] 3a4410398 refactor(tmpl): supply Dev from the generated package UI test barrel
- [x] 0f80bc5d2 refactor(specimens): source Dev from package UI test barrels
- [x] 28b3ff3b4 refactor(passkey): retain callback occurrences in the pure specimen
- [x] 55991a168 refactor(ui-components): rename the EventView scaffold to EventsView
- [x] 80c40cc79 refactor(tmpl): drop the unused DEFAULTS alias from UI scaffolds
- [x] 5bce8faaa feat(ui-components): add Anchor.Button for inline actions
- [x] bdc01fe39 feat(ui-components): render supplied events with count and list modes
- [x] 1b7fba0a2 feat(ui-components): forward aria-expanded and aria-controls on Button
- [x] db9fb57e7 fix(ui-components): align the KeyValue.ActionButton focus ring with its filled edge
- [x] 0a7b77610 feat(ui-components): support host-owned EventsView disclosure
- [x] 0804336f7 refactor(ui-components): use canonical CSS edge types
- [x] 7ce48cb42 refactor(ui-components): migrate remaining Style and WebFont aliases
- [x] fcaa7f92e feat(ui-components): share KeyValue.EmptyValue across absent-value readouts
- [x] 6b4495efe refactor(ui-components): resolve KeyValue cursor targets directly during row rendering
- [x] a5f30a6d3 fix(ui-components): strengthen the shared settled focus outline
- [x] 79db0d8e9 feat(ui-components): show KeyValue root focus and allow arrow entry without a current row
- [x] 27329fc85 fix(ui-components): inherit the shared stroke style in compact focus outlines
- [x] 85fef99fb fix(ui-components): preserve link focus outlines in truncated KeyValue cells
- [x] 1f775e15e fix(ui-components): resolve compact focus outlines in the control's inline direction
- [x] 9e69981f2 refactor(ui-components)!: remove Buttons.Icons.Tools and use Dev.List in the specimen
- [x] 2ad2371f0 chore(ui-components): scaffold Button.Copy with the @sys/tmpl UI template
- [x] 506da25a2 feat(ui-components): add Button.Copy with confirmed clipboard feedback
- [x] cec2c3d9c feat(ui-components): add Buttons.Disclosure for controlled icon-only disclosure
- [x] 9e59b4845 fix(ui-components): keep KeyValue table columns aligned during cursor movement
- [x] a6c93b074 feat(ui-components): briefly show the KeyValue focus ring on keyboard return to a current row
- [x] c1d72a5c2 feat(ui-components): allow key text selection to be set independently in KeyValue
- [x] 3c804927f refactor(ui-components): extract the decorative disclosure chevron
- [x] 21942d0ee feat(ui-components): disclose full-width EventsView history from the count
- [x] c7b35be02 feat(ui-components): mark omitted older EventsView rows
- [x] aded3a236 feat(ui-components): open and close EventsView history with arrow keys
- [x] 067d8fba6 feat(ui-components): show overflow hints on plain KeyValue text
- [ ] feat(ui-components): let Left close focused EventsView history regardless of row selection
- [ ] feat(KeyValue): offer an opt-in Copy action on a row
- [ ] feat(ui-components): offer host-owned Copy all for supplied EventsView events
- [ ] feat(passkey): use EventsView in the Action callbacks readout
- [ ] test(ui-components): prove entry and one-level return across composed KeyValue roots



@sys.ui
passkey-panel.plan.md
- [x] 08ccc7e82 feat(ui): add passkey diagnostic UI baseline
- [x] 1e48de614 style(ui): refine passkey debug panel labels and intent spacing
- [x] 429560650 chore(ui): scaffold passkey integration spec and view navigation
- [x] bc242cbd3 [link-grammar.plan.md](../@sys.ui-components/link-grammar.plan.md)
- [x] b3659c530 feat(ui): expose composable passkey diagnostic sections
- [x] 5bb4c79dc feat(ui): compose passkey UI in integration specimen
- [x] 8ba1a4939 feat(passkey): add UI-independent WebAuthn ceremonies
- [x] c7e4d6686 feat(passkey): define account service contracts
- [x] aba8774ff feat(http)!: bound unary HttpCmd transport
- [x] ef977e043 chore(deps): add SimpleWebAuthn server 14.1.0
- [x] 06258c98c feat(crypto): add strict Ed25519 public-key validation
- [x] 97fc01381 feat(passkey): add minimal reference account service
- [x] 993d964f4 feat(passkey): add reusable account runtime
- [x] be9dc5bf3 feat(http): add exact method-and-path proxy routes
- [x] 11a8ab2c5 fix(http): invoke native fetch correctly in HttpCmd
- [x] ce2317f14 test(http): prove the default HttpCmd echo in a real browser
- [x] acfcefa49 feat(net): add a pure fixed TCP port predicate
- [x] 527befe6a feat(ui): serve the passkey account endpoint in the sample Cell
- [x] [service-start-order.plan.md](../@sys.cell/service-start-order.plan.md)
- [x] 229253586 feat(http): optionally strip Authorization from root proxy requests
- [x] 498918d2d feat(tools): support strict listener ports in Serve config
- [x] d4095d734 feat(ui): route the sample Cell through one browser origin
- [x] 6ca169135 feat(ui): connect real passkey operations in sample
- [x] ceeb3af68 chore(deps): expose the react-icons/gr subpath
- [x] 5d1fd43f0 feat(ui-components): forward aria-describedby to action buttons
- [x] 52c72957c test(ui): distinguish values from identity in passkey assertions
- [x] bc9f249b8 feat(ui): clarify registration guidance and diagnostics in the passkey sample
- [x] [markdown-admonition-panel.plan.md](../@sys.ui-components/markdown-admonition-panel.plan.md)
- [x] de36c11d3 fix(ui): use the compact accent button for Create Passkey
- [x] f6b1ebd41 fix(ui): keep passkey action focus rings visible at the panel edge
- [x] badd5cb7a fix(ui): shorten the passkey reference sample heading
- [x] 01b9e69eb refactor(ui): unify passkey action row order and emphasis
- [x] fcdf571b8 refactor(ui): simplify passkey panel layout and specimen presentation
- [x] 5bb675e11 feat(ui): show live passkey context in the integration sidebar
- [x] c48d4a6fa refactor(passkey): render live context inside the integration debug panel
- [x] 9f55b108b feat(passkey): expose in-memory account service counts via Cmd
- [x] 78cbfa562 refactor(passkey): clarify AccountRuntime state and action contracts
- [x] de0beb0d5 refactor(passkey): group account runtime and service module paths
- [x] a3999580e refactor(passkey): rename runtime and service Options to CreateOptions
- [ ] refactor(passkey): expose the host-owned panel controller through ui.controller
- [ ] refactor(passkey): expose service counts through runtime.info
- [ ] feat(ui): show account service counts below passkey Context
- [ ] refactor(passkey): pass live context to Debug without an account handle
- [ ] test(passkey): reduce specimen coverage to host-owned behavior




@sys
deno-api-containment.plan.md
- [x] 5d789e432 docs(sys): map Deno capability owners and public facades
- [x] b328700ab docs(sys): checkpoint direct Deno usage audit
- [ ] docs(sys): audit direct Deno usage across the repository
- [ ] docs(sys): design capability-sized Deno containment migrations



@sys.tmpl
workspace-authority-discovery.plan.md
- [ ] perf(tmpl): bound local workspace authority discovery to authored inputs



1. workspace-ci-closeout.plan.md
2. workspace-chunking-and-ui-components-bundle.plan.md
3. html-subresource-integrity.plan.md
4. r2-public-delivery.plan.md



@sys.fs
dist-metadata.plan.md
- [ ] [dist-content-identity.plan.md](./dist-content-identity.plan.md)
- [ ] refactor(dist)!: move descriptive metadata into optional .meta

@sample.r2
private-image-delivery.plan.md
- [x] 8498fb608 feat(sample.r2): demonstrate private R2 image delivery



@sys.driver-vite
preview-startup-failure.plan.md
- [ ] fix(net): bound port selection and preserve probe refusal
- [ ] fix(driver-vite): report occupied preview ports with checked retry hints



@sys.driver-pi
upstream-runtime-compatibility.plan.md
- [x] test(driver-pi): verify upstream CLI compatibility in isolation
- [x] fix(driver-pi): preserve Pi child exit status
- [ ] fix(driver-pi): adopt current Pi with verified Deno compatibility

pi-compile-cache-pr.plan.md
- [ ] fix(coding-agent): make compile cache initialization optional
- [ ] GATE Pi maintainers approve contributor PR submission
- [ ] GATE Human approves final PR wording and submission





@sys.driver-cloudflare
r2-delivery-extraction.plan.md
- [x] ff24c6d98 refactor(pkg): extract verified Dist projections and shared selection
- [x] df5f3c67e refactor(driver-cloudflare): adopt shared Dist projections and pins in the sample
- [x] 626c8c5ce test(driver-cloudflare): right-size R2 sample coverage
- [x] 1cac22d67 fix(driver-vite): pass captured build base to the Vite child
- [x] 9c569c13e refactor(driver-cloudflare): construct read routes from pinned Dist manifests
- [x] cc074d82a refactor(driver-cloudflare): move ReadRoute helpers into u/
- [x] a1e8be68d refactor(tools): expose safe Deploy failure diagnostics
- [x] 652d1daa7 fix(http): settle server shutdown and completion failures together
- [x] b3f14a5ee refactor(driver-cloudflare): reduce the R2 sample to policy and library calls


@sys.driver-cloudflare
r2-public-delivery.plan.md
- [x] bb6fad039 feat(tools): admit captured endpoint inputs for Deploy.push
- [x] bc0d8e416 refactor(driver-cloudflare): remove temporary sample push configuration
- [x] GATE Phil confirms the public/private R2 targets, public HTTPS asset base, and owned prefix
- [x] 0deb22c3c docs(driver-cloudflare): simplify R2 sample setup and verification
- [x] e8a88471a feat(yaml): add non-empty env resolution and unavailable-ref metadata
- [x] 2889d1e89 feat(event): transport explicitly exposed command diagnostics
- [x] fd417a579 refactor(event): organize command implementation by file role
- [x] ccaf213fd refactor(event): separate command client orchestration from adapters
- [x] 3c8f9c38e feat(driver-cloudflare): demonstrate public Vite assets with private R2 shell delivery
- [x] [r2-delivery-extraction.plan.md](r2-delivery-extraction.plan.md)
- [ ] feat(driver-cloudflare): integrate the template service worker with mixed R2 delivery



@sys.driver.cloudflare
r2-web-exposure.plan.md
- [x] 07a0a8028 chore(tmpl:pkg): scaffold @sys/web package
- [x] [r2-files-delivery.plan.md](../@sys.tools/r2-files-delivery.plan.md)
- [x] 12167cd70 feat(driver-cloudflare): expose presigned object reads
- [x] a54a39f98 feat(driver-cloudflare): add R2-backed application read routes
- [x] e242fbce4 feat(driver-cloudflare): add self-contained R2 deployment sample
- [x] db0e67864 docs(driver-cloudflare): clarify R2 sample workflow
- [x] e2e0afd44 feat(driver-cloudflare): add explicit sample routes and root redirect
- [x] 9f062ede0 refactor(driver-cloudflare): group sample application helpers
- [x] 6153361a0 refactor(driver-cloudflare): normalize sample app module layout
- [x] 3bb85eb9f chore(driver-cloudflare): remove unused sample staging task
- [x] d5248f6fa style(driver-cloudflare): separate sample explanation lines
- [x] 920158a72 style(driver-cloudflare): separate sample explanation lines
- [x] GATE owner authorizes local application proof against selected live R2 objects
- [x] 54afcb4a4 test(driver-cloudflare): add pinned local delivery probe
- [x] 204fca7d9 refactor(exports)!: standardize package type entrypoints on /t
- [x] 867add7c5 fix(tools): compare R2 manifest identity before skipping publication
- [x] e01433a26 docs(driver-cloudflare): describe the local proof task
- [x] 4f72461bb style(driver-cloudflare): clarify build checksum output
- [x] 4f5ebb73a feat(cli): add fitted label-value pair rendering
- [x] 35be4e1b0 feat(driver-cloudflare): add push progress and consolidate script helpers
- [x] 20e0464b7 feat(driver-cloudflare): clarify sample UI and show same-origin fetches
- [x] 43799c643 feat(http): support cell-aware startup detail presentation
- [x] 1a3667ffc refactor(http): separate startup presentation and file-serving helpers
- [x] 7c9fecaa5 refactor(driver-cloudflare): centralize sample build selection
- [x] 0169c2c20 feat(pkg): add canonical Dist pin contracts
- [x] 73c59650d refactor(driver-cloudflare): bootstrap sample routes from a pinned manifest
- [x] e210dc608 test(driver-cloudflare): verify local R2 application delivery
- [ ] [r2-public-delivery.plan.md](../@sys.driver-cloudflare/r2-public-delivery.plan.md)
- [ ] GATE owner authorizes the first R2-backed app hostname and bounded deployment/exposure operations
- [ ] test(driver-cloudflare): verify hosted R2 application delivery






@sys.driver-pi
start-ui-release-evidence.plan.md
...
- [x] c39511c15 [verified-package-ui-release.plan.md](verified-package-ui-release.plan.md)
- [ ] GATE release owner selects versioned artifact provider/path, public HTTPS proof origin, browser/filesystem floors, and prior-local-worker migration
- [x] [r2-files-delivery.plan.md](../@sys.tools/r2-files-delivery.plan.md)
- [ ] [r2-web-exposure.plan.md](../@sys.driver.cloudflare/r2-web-exposure.plan.md)
- [ ] feat(driver-pi): bind published GUI Dist evidence for release


# Maintenance ----------------------------------------------------------------------


@sys.workspace
native-windows-ci-baseline.plan.md
- [x] ce5d1be24 refactor(workspace): name Linux test workflow explicitly
- [x] 20eb0e570 feat(workspace): generate native Windows test workflows
- [x] 27b6cb5fa test(ci): clear native Windows admission blockers
- [ ] test(ci): establish native Windows proof with @sys/std


@sys.cli
system-owned-spinner.plan.md
- [ ] feat(process): expose canonical stderr output
- [ ] fix(driver-vite): stop build feedback before failure output
- [ ] fix(tools): stop daemon feedback before clearing the terminal
- [ ] refactor(cli): replace Ora with an owned spinner runtime
- [ ] chore(deps): remove Ora from the workspace graph


@sys.tools
deploy-state-containment.plan.md
- [x] 9537de5ee fix(tools): contain build coordination in source-owned dev state
- [ ] chore(deploy): isolate the fs.db.team development workflow

@sys.driver-crdt
cmd-first-kernels.plan.md
- [x] 7b0f48ff3 test(driver-crdt): establish isolated native and immutable contract fixtures
- [x] f24076d6c test(driver-crdt): compare async-owner and native-replica mutation paths
- [ ] test(driver-crdt): prove editor reconciliation and boundary failure behavior
- [ ] docs(driver-crdt): specify draft-one contracts from topology evidence



