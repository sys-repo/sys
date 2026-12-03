import { Args, Fs, Json, type t } from '../common.ts';
import { PiFs } from '../../m.core/u.fs.ts';
import { parseGitRootMode } from './u.git-root.ts';
import { PI_AGENT_IMPORT, resolvePkg } from './u.resolve.pkg.ts';
import { resolveRead } from './u.resolve.read.ts';
import { resolveWrite } from './u.resolve.write.ts';
import { resolveTempArtifactRoots } from './u.runtime.ts';

export type PermissionScope = {
  readonly read: readonly t.StringPath[];
  readonly write: readonly t.StringPath[];
  readonly ffi: t.StringDir;
  readonly tempArtifactRoots: readonly t.StringPath[];
  readonly allowAll: boolean;
};

type ToArgsOptions = {
  readonly allowAll?: boolean;
  readonly pkg?: t.StringModuleSpecifier;
  readonly preload?: string;
};

export const PiArgs = {
  parse(argv: readonly string[] = []): t.PiCli.ParsedArgs {
    const { wrapper, passthrough } = partitionArgv(argv);
    const parsed = Args.parse<
      t.PiCli.ParsedArgs & {
        readonly 'allow-all'?: boolean;
        readonly 'git-root'?: string;
      }
    >(wrapper, {
      boolean: ['help', 'allow-all'],
      string: ['git-root'],
      alias: { h: 'help', A: 'allow-all' },
    });
    const gitRoot = parseGitRootMode(parsed['git-root']);

    return {
      help: parsed.help === true,
      ...(parsed['allow-all'] === true ? { allowAll: true } : {}),
      ...(gitRoot ? { gitRoot } : {}),
      _: parsed.help === true ? [] : passthrough,
    };
  },

  async toArgs(
    cwd: t.StringDir,
    args: readonly string[],
    read: readonly t.StringPath[] = [],
    write: readonly t.StringPath[] = [],
    opts: ToArgsOptions = {},
  ) {
    const specifier = await resolvePkg({ cwd, pkg: opts.pkg });
    if (opts.allowAll === true) return launchArgs(args, ['--allow-all'], specifier, opts.preload);
    const scope = await resolvePermissionScope({ root: cwd, read, write });
    return preparedLaunchArgs(args, scope, specifier, opts.preload);
  },

  toAgentDir(cwd: t.StringDir) {
    return Fs.join(cwd, '.pi', 'agent');
  },

  toSysDir(cwd: t.StringDir) {
    return Fs.join(cwd, ...PiFs.sysDirSegments);
  },

  toTmpDir(cwd: t.StringDir) {
    return Fs.join(cwd, ...PiFs.sysTmpSegments);
  },

  toDenoDir(cwd: t.StringDir) {
    return Fs.join(PiArgs.toTmpDir(cwd), 'deno');
  },

  toHomeDir(cwd: t.StringDir) {
    return Fs.join(PiArgs.toTmpDir(cwd), 'home');
  },

  import: PI_AGENT_IMPORT,
} as const;

/** Resolve the structured filesystem scopes used by both the report and the child. */
export async function resolvePermissionScope(input: {
  readonly root: t.StringDir;
  readonly read?: readonly t.StringPath[];
  readonly write?: readonly t.StringPath[];
  readonly allowAll?: boolean;
}): Promise<PermissionScope> {
  const root = input.root;
  const allowAll = input.allowAll === true;
  const ffi = PiArgs.toDenoDir(root);
  if (!allowAll) assertTransportable('--allow-ffi', [ffi]);

  const tempArtifactRoots = await resolveTempArtifactRoots();
  const read = await resolveRead(root, ffi, input.read, tempArtifactRoots);
  const write = resolveWrite(root, input.write ?? [], tempArtifactRoots);
  if (!allowAll) {
    assertTransportable('--allow-read', read);
    assertTransportable('--allow-write', write);
  }
  return { read, write, ffi, tempArtifactRoots, allowAll };
}

/** Serialize the scope already admitted by profile resolution without reading ambient state. */
export function preparedLaunchArgs(
  args: readonly string[],
  scope: PermissionScope,
  pkg: t.StringModuleSpecifier,
  preload?: string,
) {
  const permissions = scope.allowAll ? ['--allow-all'] : [
    '--allow-env',
    '--allow-net',
    '--allow-run',
    '--allow-sys=homedir,osRelease,uid',
    `--allow-read=${scope.read.join(',')}`,
    `--allow-write=${scope.write.join(',')}`,
    `--allow-ffi=${scope.ffi}`,
  ];
  return launchArgs(args, permissions, pkg, preload);
}

function launchArgs(
  args: readonly string[],
  permissions: readonly string[],
  pkg: t.StringModuleSpecifier,
  preload?: string,
) {
  return [
    'run',
    '--no-prompt',
    '--no-lock',
    '--node-modules-dir=none',
    ...permissions,
    ...(preload ? [`--preload=${preload}`] : []),
    pkg,
    '--no-extensions',
    '--no-skills',
    '--no-prompt-templates',
    '--no-context-files',
    ...args,
  ] as const;
}

/** Neither comma-list delimiters nor NUL can travel as literal path characters here. */
function assertTransportable(flag: string, paths: readonly t.StringPath[]) {
  const path = paths.find((path) => path.includes(',') || path.includes('\0'));
  if (path === undefined) return;
  const reason = path.includes('\0') ? 'NUL' : 'a comma';
  throw new Error(
    `Cannot pass a path containing ${reason} to Deno ${flag}: ${Json.stringify(path)}`,
  );
}

function partitionArgv(argv: readonly string[]) {
  const wrapper: string[] = [];
  const passthrough: string[] = [];

  for (let cursor = 0; cursor < argv.length; cursor += 1) {
    const arg = argv[cursor];
    if (arg === '--') {
      passthrough.push(...argv.slice(cursor + 1));
      break;
    }
    if (arg === '-h' || arg === '--help' || arg === '-A' || arg === '--allow-all') {
      wrapper.push(arg);
      continue;
    }
    if (arg === '--git-root') {
      const value = argv[cursor + 1];
      wrapper.push(arg);
      if (value) {
        wrapper.push(value);
        cursor += 1;
      }
      continue;
    }
    if (arg.startsWith('--git-root=')) {
      wrapper.push(arg);
      continue;
    }
    passthrough.push(arg);
  }

  return { wrapper, passthrough };
}
