@sys.http
proxy-root-lan-sharing.plan.md
- [x] 8ab072b71 feat(net): classify canonical RFC 1918 IPv4 literals
- [x] 60698850b feat(http): share a proxy root on a selected LAN interface
- [x] e091eaee0 fix(http): lowercase the proxy LAN status label
- [x] ba6877f15 test(tools): centralize Serve.start fixture cleanup
- [x] 6a2cf9d0a feat(sys.ui): support LAN sharing for the built view

## Commit boundaries

- `fix(http)`: the `lan` detail label in `m.HttpProxyLan.ts`, its assertions in `-lan.test.ts`, and
  `code/sys/http/README.md`. This changes an observable status string, not the startup API.
- `feat(sys.ui)`: the Cell descriptor, `-config/@sys.http/proxy.built.ts`, `-scripts/-test/-task.cell.test.ts`,
  and the package and passkey sample READMEs under `code/sys.ui/ui/`. The route YAML is unchanged.
- `test(tools)`: only `code/sys.tools/src/cli.serve/-test/-u.start.test.ts`. The fixture refactor
  can land independently; it changes neither static serving nor proxy behavior.

## Operator contract

Prerequisite: a current build in `code/sys.ui/ui/dist/`. On a fresh checkout, run `deno task build`
from `code/sys.ui/ui` first; rebuild when the assets change. `deno task serve` starts services,
not a build. A bound socket and a printed URL are not evidence that the harness exists or renders.
With that build present, one ordinary `deno task serve` on the dev Mac provides both destinations:

- `http://localhost:1234/` still works on the Mac with the complete route table, account origin,
  bearer handling, RP ID, and browser-open shortcut unchanged.
- At the same time, the Omarchy NUC can open the printed LAN address on port 1234, navigate to
  `/?dev`, and interact with the built visual harness. That listener grants anonymous reads of
  the shared root, not access to the files or accounts services.

One proxy process, one route table, two exact-address listeners. No second launch command, global
wildcard, UI launcher, LAN mode, router change, or hardcoded DHCP address. Plain LAN HTTP is
neither confidential nor peer-authenticated: only share a directory suitable for anyone on the LAN.

## Existing pieces and proposed change

Cell already selects `use`, `from`, `config`, and `variants.dev`, owns service shutdown, and opens
`browser: '/'`. `HttpProxy` already resolves exact routes, mounts, redirects and root, forwards
to fixed upstreams, and returns a single native-backed HTTP server handle. Keep those contracts.

`Net.Is.privateIPv4` classifies address literals; HTTP owns interface selection and listener policy.
Expose LAN startup only as **`HttpProxy.Lan.start()`**. Both entrypoints share one parser, resolver
and forwarding path. The `sys.ui` composition owns the built endpoint binding; dev selects ordinary
`HttpProxy`. Preserve the service name, browser selector and dependencies. Neither an HTTP alias nor
a change to Cell's selector is required. Both variants use `code/sys.ui/ui/-config/@sys.http/proxy.yaml`
as their sole route config.

**Built mode selects sharing.** `BuiltProxy.start` passes the Cell start arguments and
`interface: 'en0'` to `HttpProxy.Lan.start`. The interface name is the dev Mac's selection, not a
pinned IP or a requirement on client machines. Built startup requires that interface to have one
eligible address; it must not silently pick another interface or fall back to local-only. Dev
selects ordinary `HttpProxy` directly. There is no machine-local settings file, second launcher,
Cell API change, or LAN listener on the built view server itself.

## HTTP-owner invariants

- When enabled, require a loopback primary, a configured root and a strict fixed nonzero port.
  For this home-LAN contract, eligible means an assigned RFC 1918 IPv4 address on the exact named
  interface. Require one distinct eligible address. On zero or multiple matches, name the interface
  and reason and fail startup; no wildcard, other interface, port fallback or partial service.
  This is address selection at startup, not a source-network ACL or a live DHCP subscription.
- Select policy by accepting **socket**. On the LAN child, validate its own numeric authority,
  allow only GET/HEAD without upgrade, and dispatch only when the **full** resolver result is
  `root`. A reserved wrong-method exact path, mount, or mount-slash redirect must not fall through
  to root. Reject before any upstream fetch or redirect. Keep the local handler unchanged.
- Anonymous forwarding: do not forward `Authorization` or `Cookie` from the LAN request or give
  the browser an upstream `Set-Cookie`. Apply existing hop-by-hop header rules, regenerate Host for
  the upstream target, and do not synthesize Origin. Do not weaken account or filesystem checks.
- `HttpProxy.start()` continues to return its existing single-listener `HttpServer.Started`.
  `HttpProxy.Lan.start()` owns one waitable service lifecycle, not a fiction that one native handle covers
  two sockets. Report ready only after both binds. Before returning the handle, the endpoint owns
  rollback: on bind failure or cancellation, close and join acquired children, preserve the cause,
  and publish no ready address. After readiness, the first unexpected child settlement triggers
  sibling shutdown immediately, even if the child fulfilled normally. After joining, reject the
  aggregate `finished` with the child identity and failure (or unexpected-stop diagnostic), so Cell
  reports failure. Requested quit is normal; repeated `close` joins the same cleanup. One owner
  for keyboard and status. Prove address reuse; a request for shutdown is not a completed join.
- Preserve the local browser selector as a single unambiguous target. Report the actual LAN URL
  separately, after bind. Cell's raw and interactive reporters must make the address usable;
  details can be elided by terminal layout, so prove the rendered result rather than just status.

## Disclosure and non-goals

The built view uses `Serve` over the current `dist/` directory, including incidental servable
files and directory diagnostics. This is not a pinned build inventory or a no-symlink guarantee.
Do not change the serving boundary by implication. Dev must gain no LAN **proxy** listener; Vite's
existing wildcard bind and direct dev socket are separate. No LAN passkeys, HMR, Files bridge,
HTTPS, mDNS, or UI rewrites. `localhost` hardcoded by a live specimen on the NUC denotes the NUC.

## Verification record

- Pre-landing checks passed: HTTP LAN and exact routes (6 tests / 26 steps), UI Cell binding
  (1 / 3), and Serve (12 / 78). On the Mac, the proxy listened on loopback and the selected
  `en0` IPv4 address on port `1234`; `4040`, `5050`, and `5051` listened only on loopback.
- Cell publishes the LAN address as a proxy detail, not a browser target. The proxy publishes local
  URLs for both `/` and the account command; `browser: '/'` selects only the localhost root.
  The Mac ready screen was observed before the label changed from `LAN` to `lan`; the final casing
  was verified in status tests, not in a fresh 80×24 capture.
- Operator accepted the Mac browser check for closure: the built `@sys/ui` 0.0.53 landing page
  rendered at `http://192.168.1.147:1234/`. This shows the numeric proxy origin works on the
  serving Mac. A second-machine visit is optional follow-up, not a closure condition.
  A live `O` handoff and a localhost passkey ceremony were not observed in this verification.

## Acceptance checks

1. HTTP owner: controlled interface facts and independent upstream arrival counters. Test local
   exact commands vs LAN root reads, both verbs, reservations, mounts, redirects, wrong authority,
   upgrade, request/response credentials and zero dispatch on refusals. Test explicit in-memory and YAML route settings, invalid
   interface selections, collisions at either bind, cancellation between acquisitions, unexpected child
   fulfillment and rejection, requested quit, repeat close and immediate address reuse. Preserve
   normal config-edit and single-listener behavior.
2. Cell composition: verify built and dev resolve the intended endpoint objects and the same route
   file. Capture raw output and the four-service interactive ready frame at 80×24: the full `lan`
   address must be visible under `sys.ui:proxy`, not `sys.ui:view`. Distinguish the selected
   localhost browser target from an observed `O` handoff. Check real Mac
   sockets simultaneously: loopback and selected IPv4 on 1234; 4040, 5050, 5051 loopback-only in
   built mode. Check unchanged local passkey flow and release of owned sockets on quit/failure.
3. Optional Omarchy follow-up: open the actual printed URL, load `/?dev`, interact with `Files.InfoPanel.Config`,
   and inspect the chunk origins. Mac socket checks do not establish NUC reachability. A harmless
   extra-file fixture documents directory disclosure; a rendered page alone proves no isolation.
