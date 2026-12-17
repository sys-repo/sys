import { Fs, type t } from '../common.ts';
import { text } from './u.windows.text.ts';

export async function write(args: t.WorkspaceCi.Test.Windows.WriteArgs) {
  const yaml = await text(args);
  const cwd = args.cwd ?? Fs.cwd();
  const target = Fs.resolve(cwd, args.target);
  const existing = (await Fs.readText(target)).data;
  const changed = existing !== yaml;
  if (changed) await Fs.write(target, yaml, { throw: true });
  return { target, yaml, count: args.paths.length, changed };
}
