@sys.ui-components
dev-composition-primitives.plan.md
- [x] d6a8ca8c9 test(ui-components): clarify public leaf export contracts
- [x] d9fa9161f feat(ui-components): add Dev Help Markdown composition primitive
- [x] c6b4e3fb1 refactor(ui-components): compose KeyValue cursor help with Dev Markdown
- [x] 4579dd77d refactor(ui-components): extract Dev Help composition module
- [x] 5f83a4c58 style(ui-components): strengthen Anchor underline contrast
- [x] 0f8a1daec refactor(ui-dev): rename devharness Dev aggregate to Harness

## Closeout

The Dev Help composition work is complete. KeyValue cursor help uses `Dev.Help.Markdown.UI`;
the harness runtime remains separate under `Harness`.

`Dev.KeyValue.Controls.UI` was not implemented and is not a deliverable of this plan. Reconsider it
as separate work only when two real debug panels demonstrate the same reusable layout. The API is
unsettled; callers must retain ownership of signals, state, labels, callbacks, and persistence.
Direct `Button` and `KeyValue` composition remain available.

## Closeout verification

At `20b05bd61`, all six opening-arc hashes and subjects matched reachable commits in order.
Focused `deno task test --trace-leaks` runs at that baseline passed:

- `@sys/ui-components`: public leaf exports, Dev Help and Markdown rendering, KeyValue cursor-help
  integration, and Anchor regressions (15 tests, 138 steps).
- `@sys/ui-dev`: public `Harness` export and headless specimen entry (2 tests, 2 steps).

These runs verify automated contracts and headless rendering, not live-browser underline contrast
or assistive-technology behavior.

## Related history

Dev.List choices/methods, neutral markers, and initial consumer adoptions were delivered under the
archived `-agent/-plan/@sys.ui-components/dev-list-controls.plan.md`. Its final snapshot is
`6e709735d`; `da05df7d5` removed it. Recover that snapshot for its Anchor reference and migration
history rather than treating it as a live plan. Shared rich-label rendering and the shared Dev
composition specimen were explicitly deferred outside that completed delivery boundary.

`-agent/-plan/@sys.ui-components/inline-label.plan.md` subsequently delivered production
`Text.Label`, BulletList string-label rendering, and Anchor sample-label adoption. Its final
snapshot is `c62909401`; `8a7f937c5` removed it. The shared Dev composition specimen remains
separately deferred; it is not unfinished work in this plan.

## Package boundary

```text
@sys/ui-dev                  → raw dev harness chassis/runtime/router/index
@sys/ui-components           → production UI primitives
@sys/ui-components/react/dev → dev-only composition over ui-components
```

`Dev` remains exclusive to `@sys/ui-components/react/dev`. `Harness` remains the `@sys/ui-dev`
aggregate.

`@sys/ui-components/react/dev` may own:

- reusable dev-only composition over production components;
- repeated debug-panel micro-structures;
- explicit composition of `Button`, `Chip`, `Anchor`, `KeyValue`, and `Prose.Markdown`.

It must not own:

- devharness routing or module-index behavior;
- caller state, signals, callbacks, or persistence;
- production component policy;
- one-off abstractions extracted from a single large spec panel.

## Landed Dev Help surface

```tsx
import { Dev } from '@sys/ui-components/react/dev';

<Dev.Help.Markdown.UI value={markdown} theme={theme} renderers={overrides} />;
```

`Dev.Help.Markdown.UI` composes `Prose.Markdown` with compact typography, `Chip.UI` for inline code,
and Anchor rendering for links. The default link renderer requests a new tab only for absolute
HTTP(S) references. Caller renderer and style overrides are preserved; harness runtime and routing
remain separate.

## Non-goals

- No Markdown parser or production `Prose.Markdown` renderer work in this plan.
- No resurrection of the retired Markdown-backed dev-help-panel plan.
- No `@sys/ui-dev` kitchen-sink control framework.
- No hidden state or storage codec inside a Dev helper.
