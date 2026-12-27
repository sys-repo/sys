# DevHarness (Primitives)

Development harness for visual specs: render layout, spec execution, and runtime context.

## Subject geometry and trace lines

Trace lines mark the space allocated to the subject. They are guides, not clipping boundaries.

If a control sits outside the subject, leave room for it and its focus ring in the surrounding host.
The host can still clip them. Don’t shrink the subject to fit the control inside the guides.

**Example: a copy button (⧉) beside a row.** The row keeps all 280px. The button sits beyond the
right guide in LTR, the left guide in RTL.

```text
│←────── 280px ──────→│
│ primary content     │ ⧉
│ ─────────────────── │
```

Compare the same content with and without the external control. Check that the bounds, alignment and
truncation of the content stay the same and that the control is visible and clickable.

## Spec-owned state

Renderers receive `{ id, size }`. Keep state in the spec or component. If the subject renderer reads
spec-owned state directly, call `ctx.redraw('subject')` when that state changes.

## `/react/devharness/spec`

Typed entry point for spec loading and materialization:

```ts
import { Loader, type t } from '@sys/ui-dev/react/devharness/spec';
```

Source spec:

```tsx
import { Loader, type t } from '@sys/ui-dev/react/devharness/spec';
import { Spec } from '@sys/ui-dev/react/devharness';

type Foo = { count: number };

export const createSpec: t.Loader.Factory<Foo> = (params) => {
  return Spec.describe('MySpec', (e) => {
    e.it('init', (e) => {
      const ctx = Spec.ctx(e);
      ctx.subject.render(() => <div>{`👋 hello ${params.count}`}</div>);
    });
  });
};

export default createSpec({ count: 0 });
```

Declaring parameterized specs:

```ts
import { Loader, type t } from '@sys/ui-dev/react/devharness/spec';

export const Specs = {
  'sample.foo': Loader.load(() => import('./-SPEC.tsx'), { count: 123 }),
} as t.SpecImports;
```
