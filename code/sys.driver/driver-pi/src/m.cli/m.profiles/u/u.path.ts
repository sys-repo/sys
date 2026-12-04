import { Env, Fs, Path, type t } from '../common.ts';
import { runtimeRoot } from '../../u/u.runtime.ts';

/**
 * Profile YAML path contract.
 *
 * Ordinary relative paths use the runtime root. Authored path lists interpret
 * a leading `~` component as launcher HOME. Selectors and caller
 * arguments do not pass through that grammar.
 */
export const ProfilePath = {
  root(cwd: t.PiCli.Cwd): t.StringDir {
    return runtimeRoot(cwd, 'Pi profile');
  },

  resolve(root: t.StringDir, path: t.StringPath): t.StringPath {
    return Fs.resolve(root, path) as t.StringPath;
  },

  resolveAll(root: t.StringDir, paths?: readonly t.StringPath[]): readonly t.StringPath[] {
    return (paths ?? []).map((path) => ProfilePath.resolve(root, path));
  },

  /** Resolve one preview or launch against a single lazy observation of launcher HOME. */
  async resolveAuthored(
    root: t.StringDir,
    profile: t.PiCliProfiles.Yaml.Profile = {},
    readHome: () => Promise<string> = readLauncherHome,
  ) {
    const { sandbox, skills } = profile;
    let home: string | undefined;
    async function list(field: string, paths: readonly string[] = []) {
      const result: t.StringPath[] = [];
      for (const [index, path] of paths.entries()) {
        if (path === '~' || path.startsWith('~/')) {
          home ??= await requireHome(readHome, `${field}[${index}]`);
          // Keep even a repeated slash in `~//notes` relative to home.
          result.push(Fs.resolve(home, `.${path.slice(1)}`));
        } else {
          result.push(ProfilePath.resolve(root, path));
        }
      }
      return result;
    }
    return {
      read: await list('sandbox.capability.read', sandbox?.capability?.read),
      write: await list('sandbox.capability.write', sandbox?.capability?.write),
      append: await list('sandbox.context.append', sandbox?.context?.append),
      skills: await list('skills', skills),
    };
  },
} as const;

/** Read the host environment only; neither a dotenv file nor child overrides supply HOME. */
async function readLauncherHome() {
  return (await Env.load({ search: 'none' })).get('HOME');
}

async function requireHome(read: () => Promise<string>, entry: string) {
  let home: string;
  try {
    home = await read();
  } catch (cause) {
    throw new Error(`${entry}: launcher HOME is unreadable.`, { cause });
  }
  if (!home) throw new Error(`${entry}: launcher HOME is missing or empty.`);
  if (!Path.Is.absolute(home) || home.includes('\0')) {
    throw new Error(`${entry}: launcher HOME must be an absolute path without NUL.`);
  }
  return home;
}
