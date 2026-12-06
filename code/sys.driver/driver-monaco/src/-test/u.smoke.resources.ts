import { Str } from './common.ts';

/** Validate the observed runtime requests and return the number beneath this document's vs/ root. */
export function runtimeResourceCount(names: readonly string[], page: URL, baseURI: string) {
  const root = new URL('./vs/', baseURI);
  const urls = names.map((name) => new URL(name, page));
  const local = urls
    .filter(({ origin }) => origin === root.origin)
    .filter(({ pathname }) => pathname.startsWith(root.pathname));

  for (const path of ['loader.js', 'editor/editor.main.js', 'editor/editor.main.css']) {
    if (local.some((url) => url.pathname === root.pathname + path)) continue;
    const observed = urls.filter((url) => url.pathname.includes('/vs/')).join(', ') || 'none';
    const message = Str.dedent(`
      Missing Monaco runtime resource: ${path}.
      Expected root: ${root.href}
      Document: ${page.href}
      Observed Monaco resources: ${observed}
    `);
    throw new Error(message);
  }

  const external = urls
    .filter(({ protocol }) => protocol === 'http:' || protocol === 'https:')
    .filter(({ origin }) => origin !== page.origin)
    .map(({ href }) => href)
    .join(', ');
  if (external) throw new Error(`Third-party browser resources: ${external}.`);
  return local.length;
}
