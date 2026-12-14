import { Err, Fs, FsPkg, Is, Json, Num, Obj, type t } from './common.ts';
import { fail } from './u.result.ts';
import { readBytes } from './u.run.io.ts';

export async function readArtifactBytes(
  data: t.Signer.ResultData,
  args: t.DistSigner.Run.Args,
): Promise<{ ok: true; bytes: Uint8Array } | { ok: false; res: t.Signer.ResultFail }> {
  const { artifact } = args;
  if (artifact.kind === 'dist.json') return await readDistBytes(data, args);
  return await readBytes(data, artifact.path, 'artifact');
}

async function readDistBytes(
  data: t.Signer.ResultData,
  args: t.DistSigner.Run.Args,
): Promise<{ ok: true; bytes: Uint8Array } | { ok: false; res: t.Signer.ResultFail }> {
  const { path } = args.artifact;
  const loaded = await FsPkg.Dist.load(path);

  if (!loaded.exists || loaded.kind === 'missing') {
    return {
      ok: false,
      res: fail(
        data,
        'read',
        'E_READ',
        loaded.error ?? { name: 'Error', message: `dist.json does not exist: ${path}` },
      ),
    };
  }

  if (!loaded.dist || loaded.kind !== 'canonical') {
    return {
      ok: false,
      res: fail(
        data,
        'parse',
        'E_PARSE',
        loaded.error ?? {
          name: 'Error',
          message: `Expected a canonical dist.json: ${loaded.path}`,
        },
      ),
    };
  }

  const writeBack = args.mode !== 'verify' && (args.writeBack?.distSignDescriptor ?? true);
  try {
    // Check the entire parsed document before replacing any part of it, including build.sign.
    assertFiniteNumbers(loaded.dist);
    const dist = writeBack ? withSignDescriptor(loaded.dist, args) : loaded.dist;
    const bytes = encodeDistSignatureInput(dist);
    if (writeBack && bytes.byteLength > FsPkg.Dist.limits.manifestBytes) {
      throw new Error('Signed Dist manifest exceeds the dist.json file size limit.');
    }
    if (writeBack) {
      const written = await Fs.write(path, bytes);
      if (written.error) return { ok: false, res: fail(data, 'write', 'E_WRITE', written.error) };
    }
    return { ok: true, bytes };
  } catch (cause) {
    return {
      ok: false,
      res: fail(
        data,
        'canonicalize',
        'E_CANONICALIZE',
        Err.std('Failed to canonicalize dist.json for signing.', { cause }),
      ),
    };
  }
}

function withSignDescriptor(
  dist: t.DistPkg,
  args: t.DistSigner.Run.ArgsSign | t.DistSigner.Run.ArgsSignVerify,
): t.DistPkg {
  const sign = {
    path: signatureDescriptorPath(args.artifact.path, args.signature.path),
    scheme: 'Ed25519',
    ...(args.identityRef ? { key: args.identityRef } : {}),
  } satisfies t.DistPkg['build']['sign'];
  return { ...dist, build: { ...dist.build, sign } };
}

function signatureDescriptorPath(
  artifactPath: t.StringPath,
  signaturePath: t.StringPath,
): t.StringPath {
  const artifactDir = Fs.dirname(artifactPath);
  const sigDir = Fs.dirname(signaturePath);
  if (artifactDir === sigDir) return `./${Fs.basename(signaturePath)}`;
  return signaturePath;
}

function assertFiniteNumbers(input: unknown): void {
  if (Is.num(input) && !Num.Is.finite(input)) {
    throw new Error('Non-finite numbers are not supported in signed Dist documents.');
  }
  if (Is.array(input)) {
    for (const value of input) assertFiniteNumbers(value);
  } else if (Is.record(input)) {
    for (const key of Obj.keys(input)) assertFiniteNumbers(input[key]);
  }
}

/** UTF-8 of the ordered document with two-space indentation and exactly two final LFs. */
function encodeDistSignatureInput(dist: t.DistPkg): Uint8Array<ArrayBuffer> {
  const text = Json.stringify(canonicalizeJson(dist), 2).trimEnd();
  return new TextEncoder().encode(`${text}\n\n`);
}

function canonicalizeJson(input: unknown): unknown {
  if (Is.array(input)) return input.map(canonicalizeJson);
  if (!Is.record(input)) return input;

  // Create own data properties; assignment can dispatch inherited setters (including __proto__).
  return Object.fromEntries(
    Obj.keys(input).sort().map((key) => [key, canonicalizeJson(input[key])]),
  );
}
