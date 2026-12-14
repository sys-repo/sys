import { lstat } from '@sys/fs/observe';
import type { t } from '../common.ts';
import { Ocr } from '../../../m.core/m.extension/m.ocr/mod.ts';
import { Sandbox } from '../../../m.core/m.extension/m.sandbox/mod.ts';
import { Zip } from '../../../m.core/m.extension/m.zip/mod.ts';

export type ResolveExtensionsInput = {
  cwd: t.StringDir;
  enabled: boolean;
  sandboxFs: t.PiSandboxFsExtension.Policy;
  zip?: t.PiCliProfiles.Tools.Zip;
  ocr?: t.PiOcrExtension.Extension.PolicyInput;
};

/**
 * Materialize enabled extensions before deriving any loader or advertisement output.
 */
export async function resolveExtensions(input: ResolveExtensionsInput) {
  if (!input.enabled) return { args: [], promptArgs: [], tools: [], contributions: [] };

  const { cwd, sandboxFs, ocr, zip } = input;
  const loaded: Contribution[] = [];
  const tools = Sandbox.Fs.toolNames(sandboxFs);
  if (tools.length) {
    const { args } = await Sandbox.Fs.write({ cwd, policy: sandboxFs });
    loaded.push({
      name: 'filesystem tool contract',
      args,
      promptArgs: Sandbox.Fs.toPromptArgs(sandboxFs),
      tools,
    });
  }
  if (ocr) {
    const { args, policy } = await writePdf(cwd, ocr, sandboxFs);
    loaded.push({
      name: 'OCR tool contract',
      args,
      promptArgs: Ocr.toPromptArgs(policy),
      tools: Ocr.toolNames(policy),
    });
  }
  if (zip?.enabled !== false) {
    const { args, policy } = await writeZip(cwd, zip, sandboxFs);
    loaded.push({
      name: 'ZIP tool contract',
      args,
      promptArgs: Zip.toPromptArgs(policy),
      tools: Zip.toolNames(policy),
    });
  }
  return {
    contributions: loaded.map((part) => part.name),
    args: loaded.flatMap((part) => part.args),
    promptArgs: loaded.flatMap((part) => part.promptArgs),
    tools: loaded.flatMap((part) => part.tools),
  };
}

/**
 * Helpers:
 */
type Contribution = {
  name: string;
  args: readonly string[];
  promptArgs: readonly string[];
  tools: readonly string[];
};

async function writePdf(
  cwd: t.StringDir,
  ocr: t.PiOcrExtension.Extension.PolicyInput,
  sandboxFs: t.PiSandboxFsExtension.Policy,
) {
  const publication = {
    writeRoots: await pdfWriteDirectories(sandboxFs.writeRoots),
    protectedRoots: sandboxFs.protectedRoots,
    copy: sandboxFs.copy.enabled,
  };
  const policy = { ...Ocr.resolveExtensionPolicy(ocr), publication };
  return await Ocr.write({ cwd, policy });
}

async function writeZip(
  cwd: t.StringDir,
  zip: ResolveExtensionsInput['zip'],
  sandboxFs: t.PiSandboxFsExtension.Policy,
) {
  const policy = await Zip.resolvePolicy({
    enabled: zip?.enabled,
    extract: zip?.extract,
    readRoots: await zipDirectoryRoots(sandboxFs.readRoots),
    writeRoots: zip?.extract ? await zipDirectoryRoots(sandboxFs.writeRoots) : [],
    protectedRoots: [...sandboxFs.protectedRoots],
  });
  return await Zip.write({ cwd, policy });
}

/** Stages and no-replace file publication need a directory, never the parent of a file grant. */
async function pdfWriteDirectories(roots: readonly t.StringPath[]) {
  const dirs: t.StringPath[] = [];
  for (const path of roots) {
    const info = await lstat(path);
    if (info?.isDirectory && !info.isSymlink) dirs.push(path);
  }
  return dirs;
}

/** Preserve directory and absent roots without broadening exact file grants to their parents. */
async function zipDirectoryRoots(roots: readonly t.StringPath[]) {
  const next: t.StringPath[] = [];
  for (const path of roots) {
    try {
      const info = await lstat(path);
      if (!info || (info.isDirectory && !info.isSymlink)) next.push(path);
    } catch {
      // Preserve inspection failures so the ZIP policy owner reports them consistently.
      next.push(path);
    }
  }
  return next;
}
