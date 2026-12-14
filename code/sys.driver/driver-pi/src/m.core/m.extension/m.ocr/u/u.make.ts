import { json } from '../-bundle/-bundle.ts';
import { Json, Path, Str, type t, TmplEngine } from '../common.ts';

const SOURCE_ROOT = 'tmpl';
const ENTRY_FILE = 'mod.ts';
const POLICY_MARKER = Str.dedent(
  `
  declare const __OCR_POLICY__: OcrPolicy;
  const POLICY: OcrPolicy = __OCR_POLICY__;
  `,
).trim();

export function makeTmpl(policy: t.PiOcrExtension.Extension.Policy) {
  const processFile: t.TmplProcessFile = (e) => {
    if (!e.path.startsWith(`${SOURCE_ROOT}/`)) return;

    const relative = e.path.slice(SOURCE_ROOT.length + 1);
    if (!relative) return e.skip('empty template path');
    assertSafeRelativePath(relative);
    if (!relative.endsWith('.ts') && relative !== 'owners.js') {
      return e.skip(`unsupported OCR template file: ${relative}`);
    }

    e.target.rename(relative, true);
    if (typeof e.text !== 'string') return e.skip('OCR template must be text');

    let next = e.text;
    if (relative === ENTRY_FILE) {
      if (next.split(POLICY_MARKER).length !== 2) throw new Error('Invalid OCR policy marker.');
      next = next.replace(POLICY_MARKER, () => `const POLICY: OcrPolicy = ${formatPolicy(policy)};`);
    }

    e.modify(next);
  };

  return TmplEngine
    .makeTmpl(json, processFile)
    .filter((e) => e.path.startsWith(`${SOURCE_ROOT}/`));
}

function formatPolicy(policy: t.PiOcrExtension.Extension.Policy) {
  return Json.stringify(policy, 2);
}

function assertSafeRelativePath(path: string) {
  if (!path) throw new Error('OCR template contains an empty path.');
  if (Path.Is.absolute(path)) throw new Error(`OCR template path must be relative: ${path}`);
  if (path.split('/').includes('..')) throw new Error(`OCR template path escapes root: ${path}`);
}
