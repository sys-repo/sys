# @sys/ui

React components for System domain models. The root exports `pkg` and types; import components from
their own entrypoints.

`/react/files` exports `Files.InfoPanel`, which displays snapshots from a Files client. Use
`UI.Uncontrolled` for plain props or `UI.Controlled` for signal-backed props.

```tsx
import { Files } from 'jsr:@sys/ui/react/files';

export function StatusPanel() {
  return <Files.InfoPanel.UI.Uncontrolled snapshot={{ status: 'ready' }} />;
}
```

Use a React TSX toolchain that resolves JSR imports. The example displays a fixed snapshot, not a
live connection. The panel does not create a Files client or read its status for you. Supply
snapshots and any callbacks for connecting, disconnecting, or toggling events.

If you create a `Files.InfoPanel.controller`, dispose it when you no longer need it.

[Files UI API](https://jsr.io/@sys/ui/doc/react/files)

## Test the built view on another machine

From `code/sys.ui/ui` on the serving Mac, run `deno task build` once and again when the assets
change. Start each session with `deno task serve`. Anyone who can reach the proxy’s `lan` address
can read files served from `dist/`; keep private files out of it.

On the other machine, open `/?dev` at the `lan` URL printed under `sys.ui:proxy` (port `1234`). The
view server on `4040` stays on loopback. Use <http://localhost:1234/> on the Mac for passkeys. Built
mode requires exactly one private (RFC 1918) IPv4 address on the Mac’s `en0` interface; otherwise
startup fails.
