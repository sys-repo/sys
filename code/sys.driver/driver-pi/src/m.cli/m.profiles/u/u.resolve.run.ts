import { Fs, type t } from '../common.ts';
import { PI_AGENT_IMPORT, reportPkg, resolvePkg } from '../../u/u.resolve.pkg.ts';
import type { PermissionScope } from '../../u/u.args.ts';
import { resolveSandbox } from '../../u/u.resolve.sandbox.ts';
import { Sandbox } from '../../../m.core/m.extension/m.sandbox/mod.ts';
import { ProfileMigrate } from '../u.migrate/mod.ts';
import { ProfileContext } from './u.context.ts';
import { ProfilesFs } from './u.fs.ts';
import { ProfilePath } from './u.path.ts';
import {
  assertNoPromptSurfacePassthrough,
  toFinalProvenanceSafetyArgs,
  toPromptArgs,
} from './u.prompt.ts';
import { preflightOcrStartup } from './u.ocr.preflight.ts';
import { RuntimeMetadata } from './u.runtime.metadata.ts';
import { resolveExtensions } from './u.resolve.extensions.ts';
import { PI_BUILTIN_TOOL_NAMES, resolveActiveToolNames } from './u.resolve.tools.ts';

export type ResolvedProfileRun = {
  readonly cwd: t.PiCli.Cwd;
  readonly args: readonly string[];
  readonly read: readonly t.StringPath[];
  readonly write: readonly t.StringPath[];
  readonly env: Record<string, string>;
  readonly allowAll?: boolean;
  readonly pkg: t.StringModuleSpecifier;
  readonly scope: PermissionScope;
  readonly sandbox: t.PiCli.SandboxSummary;
  readonly tools?: readonly string[];
};

export type ResolveRunOptions = {
  /** Reporting stage only; does not change execution or resolution behavior. */
  readonly stage?: t.PiCli.LaunchIdentity['stage'];
  /** Whether to run and persist launcher-owned extensions. */
  readonly extensions?: boolean;
  /** Preflight behavior override. */
  readonly ocrPreflight?: boolean;
};

/**
 * Resolve one validated profile into raw CLI launch inputs without starting Pi.
 * Side-effectful: migrates profiles, writes context/extensions, and may preflight OCR.
 */
export async function resolveRun(
  input: t.PiCliProfiles.RunArgs,
  options: ResolveRunOptions = {},
): Promise<ResolvedProfileRun> {
  assertNoPromptSurfacePassthrough(input.args);
  const cwd = input.cwd;
  const root = ProfilePath.root(cwd);
  const runOcrPreflight = options.ocrPreflight !== false && input.ocr?.preflight !== false;

  // Profile selection is invocation-relative, independent of paths inside the YAML.
  const activeProfile = Fs.resolve(cwd.invoked, input.config);
  await ProfileMigrate.file(activeProfile);
  const checked = await ProfilesFs.validateYaml(activeProfile);
  if (!checked.ok) throw new Error(`Could not load profile config: ${Fs.trimCwd(activeProfile)}`);

  const pkg = await resolvePkg({ cwd: root, pkg: input.pkg });
  const profile = checked.doc;
  if (profile.tools?.zip?.extract && (input.pkg !== undefined || pkg !== PI_AGENT_IMPORT)) {
    throw new Error(
      'Cooperative ZIP extraction requires the canonical dependency-selected Pi host; overrides are refused.',
    );
  }
  const prompt = profile.prompt;
  const capability = profile.sandbox?.capability;
  const authored = await ProfilePath.resolveAuthored(root, profile);
  const skillArgs = toSkillArgs(authored.skills);

  // Preserve caller paths for raw CLI resolution; extension policy receives absolute roots.
  const callerRead = input.read ?? [];
  const callerWrite = input.write ?? [];
  const read = [...authored.read, ...callerRead];
  const write = [...authored.write, ...callerWrite];
  // Check transport before a preview or launch can materialize context or extensions.
  const { scope, summary } = await resolveSandbox({ cwd, read, write, allowAll: input.allowAll });
  const env = { ...(capability?.env ?? {}), ...(input.env ?? {}) };
  const ocrPreflight = runOcrPreflight
    ? await preflightOcrStartup({
      pdf: profile.tools?.ocr?.pdf,
      env,
      setup: {
        installDeps: input.ocr?.installDeps === true,
        interactive: input.ocr?.interactive === true,
      },
    })
    : { enabled: false as const };
  if (ocrPreflight.enabled && ocrPreflight.ocrUnavailable) {
    console.warn(`ocr_pdf unavailable (PDF page inspection is enabled): ${ocrPreflight.ocrUnavailable}`);
  }
  const contextResolution = await ProfileContext.resolve({
    root,
    append: authored.append,
    defaultSystem: prompt?.system == null,
  });

  const sandboxFsPolicy = Sandbox.Fs.resolvePolicy({
    cwd,
    read: [
      ...authored.read,
      ...ProfilePath.resolveAll(root, callerRead),
      ...scope.tempArtifactRoots,
    ],
    write: [...authored.write, ...ProfilePath.resolveAll(root, callerWrite)],
    remove: profile.tools?.remove,
    move: profile.tools?.move,
    copy: profile.tools?.copy,
  });
  const extensions = await resolveExtensions({
    cwd: root,
    enabled: options.extensions !== false,
    sandboxFs: sandboxFsPolicy,
    zip: profile.tools?.zip,
    ocr: ocrPreflight.enabled
      ? {
        cwd,
        read,
        policy: ocrPreflight.policy,
        executables: ocrPreflight.executables,
        installCommand: ocrPreflight.installCommand,
      }
      : undefined,
  });
  const tools = pkg === PI_AGENT_IMPORT
    ? resolveActiveToolNames({
      args: input.args,
      source: { builtin: PI_BUILTIN_TOOL_NAMES, extension: extensions.tools },
    })
    : undefined;

  return {
    cwd,
    args: [
      ...toPromptArgs(prompt, {
        append: contextResolution.systemPromptAppend,
        finalSafety: false,
      }),
      ...contextResolution.args,
      ...extensions.promptArgs,
      ...RuntimeMetadata.toPromptArgs({ cwd, profile: activeProfile }),
      ...extensions.args,
      ...skillArgs,
      ...toFinalProvenanceSafetyArgs(),
      ...(input.args ?? []),
    ],
    read,
    write,
    env,
    allowAll: input.allowAll,
    pkg,
    scope,
    sandbox: {
      ...summary,
      context: { include: contextResolution.include },
      launch: {
        stage: options.stage ?? 'launch-input',
        resolvedAt: new Date().toISOString(),
        upstream: reportPkg(pkg),
        upstreamExplicit: input.pkg !== undefined,
        profile: activeProfile,
        system: prompt?.system == null ? 'default' : 'custom',
        contributions: [
          `system prompt: ${prompt?.system == null ? 'default' : 'custom'}`,
          ...contextResolution.contributions,
          ...extensions.contributions,
          'runtime metadata',
          'final provenance safety',
        ],
        // Preview skips extension materialization/preflight; it is not a final tool selection.
        ...(options.stage !== 'preview' && tools ? { tools } : {}),
      },
    },
    ...(tools ? { tools } : {}),
  };
}

function toSkillArgs(paths: readonly t.StringPath[]): string[] {
  return paths.flatMap((path, index) => {
    // Pi trims the resolved argument, not the spelling validated in YAML.
    if (path !== path.trim()) {
      throw new Error(`skills[${index}]: the resolved path has leading or trailing whitespace.`);
    }
    return ['--skill', path];
  });
}
