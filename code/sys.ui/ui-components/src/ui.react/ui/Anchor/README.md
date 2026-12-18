# Anchor

Use Anchor for inline navigation and for in-place actions that look like links. Choose by what the
control does, not by how it looks.

```tsx
import { A, Anchor } from '@sys/ui-components/react/anchor';
```

- **`A` (`Anchor.UI`)** is a native link. Use it for ordinary navigation or when you need native
  options such as `download` or a custom `target`.
- **`Anchor.Link`** is a native link with cues for the resource and where it opens.
  `openIn='new-tab'` requests a new browsing context; the browser decides whether that is a tab or a
  window. If that matters to users, say so in visible text rather than relying on an arrow or hover
  title alone.
- **`Anchor.Button`** is a native, non-submit button for an in-place action. Pass `onClick` and give
  icon-only buttons an accessible name with `aria-label` or `aria-labelledby`.

## Keyboard and focus

Enabled links are Tab and Shift+Tab stops by default. Enter activates a focused link using native
browser behavior. `A` and `Anchor.Link` set `tabIndex={0}` explicitly because WebKit can skip links
when the attribute is absent. Caller values take precedence. Use `tabIndex={-1}` only when another
keyboard route reaches the destination. `Anchor.Button` keeps its native Tab behavior unless you
supply a `tabIndex`.

By default, enabled controls have a dashed underline at rest and a solid underline on hover or
keyboard focus. Keyboard focus also shows an outline. If you override `:focus-visible`, you replace
the default focus treatment and must provide a visible focus indicator of your own.

## Availability

Callers choose and validate link destinations. A missing or empty `href` renders only the children.
Use `enabled={false}` to make a link unavailable: it has no `href` and is not a Tab stop.
`Anchor.Button` uses native `disabled`.

## Browser acceptance (maintainers)

Run `deno task dev` from the `@sys/ui-components` package directory. These manual checks are not
part of the Deno test suite:

- Open
  [the interaction fixture](http://localhost:1235/ui.react/ui/Anchor/-test.browser/manual.html).
  Follow its instructions for keyboard and pointer activation, form submissions, wrapping, and
  stretched-card hit targets. The plain reference link is a comparison for native browser behavior,
  not a required Tab stop.
- In the **Anchor → Link comparison** specimen, hover and then Tab to **plain / standalone**. The
  dashed underline should become solid without moving. At the specimen's default size, look for one
  CSS pixel of background between the underline and the settled outline. Wrapped prose uses a
  different outline geometry; don't expect the same clearance on each fragment.
- In **Focus comparison**, check the truncated value and caller-owned outline. Repeat with reduced
  motion (no focus arrival animation) and forced colours (visible system outline). Record the
  browser, zoom, preferences, and observed paint when reporting results.
