import { Is, Rx, type t } from './common.ts';

const TOKEN = /\bcrdt:(create\b|[A-Za-z0-9._~-]+(?:\/[A-Za-z0-9._~\-/]+)*)\b/g;

/**
 * Test hook:
 */
export const __test = {
  lastHandler: undefined as t.EditorCrdt.Link.ClickHandler | undefined,
};

/**
 * Method:
 */
export const register: t.EditorCrdt.Link.Register = async (ctx, opt) => {
  const { monaco, editor } = ctx;

  const options = wrangle.options(opt);
  const { language = 'yaml', onLinkClick } = options;
  const life = Rx.lifecycle(options.until);
  __test.lastHandler = onLinkClick;

  const subProvider = monaco.languages.registerLinkProvider(language, {
    provideLinks(model): t.Monaco.I.ILinksList {
      const text = model.getValue();
      const links: t.Monaco.I.ILink[] = [];

      for (const m of text.matchAll(TOKEN)) {
        if (m.index == null) continue;

        const raw = m[0];
        const payload = m[1] || '';

        const start = model.getPositionAt(m.index);
        const end = model.getPositionAt(m.index + raw.length);

        const startOffset = model.getOffsetAt(start);
        const endOffset = model.getOffsetAt(end);
        const q = new URLSearchParams({
          sl: String(start.lineNumber),
          sc: String(start.column),
          el: String(end.lineNumber),
          ec: String(end.column),
          so: String(startOffset),
          eo: String(endOffset),
          m: model.uri.toString(), // Monaco's model key, not its display spelling.
          rt: raw,
        }).toString();

        const range: t.Monaco.I.IRange = {
          startLineNumber: start.lineNumber,
          startColumn: start.column,
          endLineNumber: end.lineNumber,
          endColumn: end.column,
        };

        links.push({
          range,
          url: monaco.Uri.from({ scheme: 'crdt', path: payload, query: q }),
          tooltip: 'CRDT link',
        });
      }

      return { links };
    },
  });

  const subOpener = monaco.editor.registerLinkOpener({
    open(uri) {
      if (life.disposed) return false;
      if (uri.scheme !== 'crdt') return false;

      const params = new URLSearchParams(uri.query || '');
      const raw = params.get('rt') || uri.toString(true);
      const payload = (uri.path || '').replace(/^\//, '');
      const isCreate = payload === 'create' || raw === 'crdt:create';
      const origin = params.get('m');

      let modelUri: t.Monaco.Uri;
      if (isCreate) {
        // Monaco calls global openers until one accepts the link.
        const current = editor.getModel()?.uri;
        if (Is.nil(current) || current.toString() !== origin) return false;
        modelUri = current;
      } else {
        modelUri = origin
          ? monaco.Uri.parse(origin)
          : (editor.getModel()?.uri ?? monaco.Uri.parse('inmemory://model/unknown'));
      }

      const sl = Number(params.get('sl') || 0);
      const sc = Number(params.get('sc') || 0);
      const el = Number(params.get('el') || 0);
      const ec = Number(params.get('ec') || 0);
      const startOffset = Number(params.get('so') || 0);
      const endOffset = Number(params.get('eo') || 0);

      const range: t.Monaco.I.IRange = {
        startLineNumber: sl,
        startColumn: sc,
        endLineNumber: el,
        endColumn: ec,
      };
      const start = { lineNumber: sl, column: sc };
      const end = { lineNumber: el, column: ec };

      const segments: t.ObjectPath = isCreate ? [] : payload ? payload.split('/') : [];
      const path = isCreate ? ([] as t.ObjectPath) : segments.slice(1);

      const model = { uri: modelUri };
      const ev: t.EditorCrdt.Link.Click = {
        model,
        raw,
        is: { create: isCreate },
        path,
        bounds: { model, start, end, range, startOffset, endOffset },
      };

      onLinkClick?.(ev);
      return true;
    },
  });

  /**
   * Lifecycle:
   */
  life.dispose$.subscribe(() => {
    subOpener.dispose();
    subProvider.dispose();
  });
  return life;
};

/**
 * Helpers:
 */
const wrangle = {
  options(input?: Parameters<t.EditorCrdt.Link.Register>[1]): t.EditorCrdt.Link.RegisterOptions {
    if (!input) return {};
    if (typeof input === 'function') return { onLinkClick: input };
    return input;
  },
} as const;
