import { FileMap } from '@sys/fs/filemap';
import { argv, stdin } from 'node:process';
import { text } from 'node:stream/consumers';
import { Fs, Json } from '../common.ts';

export * from './-bundle.ts';

/** Compile in the task, not the writer: preparation needs no new subprocess grant. */
async function bundleOcr(owners: string, check: boolean) {
  const root = Fs.resolve(import.meta.dirname ?? '.', '..');
  const target = Fs.join(root, '-bundle/-bundle.json');
  const templates = await FileMap.toMap(Fs.join(root, 'tmpl'));
  const map = Object.fromEntries(Object.entries(templates).map(([path, data]) => [`tmpl/${path}`, data]));
  map['tmpl/common.ts'] = FileMap.Data.encode('text/plain', "export * from './owners.js';\n");
  map['tmpl/owners.js'] = FileMap.Data.encode('text/javascript', owners);
  const prepared = Json.stringify(map, 2);
  if (check) {
    const prior = await Fs.readText(target);
    if (!prior.ok || prior.data !== prepared) throw new Error(`Stale PDF extension: ${target}`);
    console.info('PDF artifact matches freshly compiled owners and authored templates.');
  } else {
    await Fs.write(target, prepared, { throw: true });
    console.info(`Prepared PDF extension: ${target}`);
  }
}

if (import.meta.main) {
  const args = argv.slice(2);
  if (args.length && !(args.length === 1 && args[0] === '--check')) {
    throw new Error('Usage: deno task prep:pdf [--check]');
  }
  // The compiler task emits this final line only after a successful exit. EOF alone could
  // be a failed build; never replace the prepared map with an empty or partial artifact.
  const marker = 'PDF_OWNER_BUILD_COMPLETE\n';
  const output = await text(stdin);
  if (!output.endsWith(marker) || output.length === marker.length) {
    throw new Error('Incomplete PDF owner build; prepared artifact unchanged.');
  }
  await bundleOcr(output.slice(0, -marker.length), args[0] === '--check');
}
