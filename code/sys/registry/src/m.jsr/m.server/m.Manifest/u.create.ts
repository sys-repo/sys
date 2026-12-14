import { Fs } from '@sys/fs';
import { fetchBlob } from '../../m.client/m.Fetch/u.fetch.ts';
import { Err, Is, JsrUrl, Num, Path, Pkg, Rx, Semver, type t } from './common.ts';

type File = t.JsrManifest.Pull.File;

const SHA256 = /^sha256-[0-9a-f]{64}$/;

/** Create a manifest helper from an existing definition. */
export const create: t.JsrManifest.Lib['create'] = (pkg, def) => {
  pkg = { ...pkg };
  def = { ...def };
  const paths = Object.freeze(Object.keys(def).sort());
  return {
    pkg,
    get paths() {
      return paths;
    },
    get def() {
      return def;
    },

    async pull(input) {
      const options = wrangle.pullOptions(input);
      const { write } = options;
      if (write === '') {
        return {
          ok: false,
          files: [],
          error: Err.std('JSR manifest write directory must not be empty'),
        };
      }

      const identity = { ...pkg };
      if (!JsrUrl.Pkg.Is.name(identity.name) || !Semver.Is.exact(identity.version)) {
        return { ok: false, files: [], error: Err.std('Invalid JSR package identity') };
      }

      const relative = Pkg.toString(identity);
      const written = write === undefined
        ? undefined
        : { absolute: Path.resolve(write, relative), relative, total: { files: 0 } };
      const errors = Err.errors();
      let files: File[];
      {
        // Latch cancellation before the caller's filter can emit on a hot source.
        using acquisition = Rx.abortable(options.until);
        const { filter } = options;
        const selected = filter ? paths.filter((path) => filter(path)) : paths;
        files = await Promise.all(
          selected.map((path) => pullFile(identity, path, def[path], acquisition.signal)),
        );
      }
      const delivered = new Map<string, t.StringPath>();

      for (const file of files) {
        if (!file.ok) {
          errors.push(file.error);
          continue;
        }
        if (!written) continue;

        // Use the selected manifest path, not the terminal URL of a redirect.
        const path = Path.join(written.absolute, file.path.slice(1));
        try {
          const existing = await Fs.stat(path);
          if (existing && !existing.isFile) {
            errors.push(`JSR manifest output is not a regular file: ${file.path}`);
            continue;
          }

          const key = outputIdentity(existing);
          const prior = key === undefined ? undefined : delivered.get(key);
          if (prior !== undefined) {
            errors.push(`JSR manifest output aliases an earlier write: ${file.path} → ${prior}`);
            continue;
          }

          // On a trusted, stable tree, only an existing target can alias a prior output.
          // Without comparable identities we cannot safely overwrite it.
          const count = written.total.files;
          if (existing && count > 0 && (key === undefined || delivered.size < count)) {
            errors.push(`Cannot distinguish JSR manifest output from earlier writes: ${file.path}`);
            continue;
          }

          const bytes = new Uint8Array(await file.data.arrayBuffer());
          await Fs.write(path, bytes, { throw: true });
          written.total.files++;
          const saved = key ?? outputIdentity(await Fs.stat(path));
          if (saved !== undefined) delivered.set(saved, file.path);
        } catch (cause) {
          errors.push(`Failed while writing JSR manifest member: ${file.path}`, { cause });
        }
      }

      return { ok: errors.ok, files, written, error: errors.toError() };
    },
  };
};

/** Use filesystem identity, not a guessed case or Unicode normalization rule. */
function outputIdentity(info: Deno.FileInfo | undefined): string | undefined {
  const dev = info?.dev;
  const ino = info?.ino;
  if (Num.Is.safeInt(dev) && dev >= 0 && Num.Is.safeInt(ino) && ino > 0) return `${dev}:${ino}`;
  return undefined;
}

/** Acquire one member only after admitting its path and required metadata. */
async function pullFile(
  pkg: t.Pkg,
  path: t.StringPath,
  metadata: unknown,
  signal: AbortSignal,
): Promise<File> {
  const reject = (message: string): File => ({
    path,
    ok: false,
    error: Err.std(`${message}: ${path}`),
  });

  if (!Is.record(metadata)) return reject('Missing or invalid JSR member metadata');
  const { checksum, size } = metadata;
  if (!Object.hasOwn(metadata, 'checksum') || !Is.str(checksum) || !SHA256.test(checksum)) {
    return reject('Invalid JSR member checksum');
  }
  if (!Object.hasOwn(metadata, 'size') || !Num.Is.safeInt(size) || size < 0) {
    return reject('Invalid JSR member size');
  }

  let url: t.StringUrl;
  try {
    const relative = path.slice(1);
    const posix = Path.Bounded.posix();
    // Require a canonical relative path and encode its literal segments for the URL.
    if (
      !path.startsWith('/') || !relative || relative.includes(':') ||
      Path.Bounded.visible(posix, relative) !== relative
    ) {
      return reject('Invalid JSR member path');
    }
    url = JsrUrl.Pkg.file(pkg, relative.split('/').map(encodeURIComponent).join('/'));
  } catch {
    return reject('Invalid JSR member path');
  }

  const response = await fetchBlob(url, { checksum }, signal);
  if (response.ok && response.data.size !== size) {
    return reject(`JSR member size mismatch (expected ${size}, received ${response.data.size})`);
  }
  return { ...response, path };
}

const wrangle = {
  pullOptions(input: Parameters<t.JsrManifest.Instance['pull']>[0]): t.JsrManifest.Pull.Options {
    if (Is.str(input)) return { write: input };
    return input ?? {};
  },
} as const;
