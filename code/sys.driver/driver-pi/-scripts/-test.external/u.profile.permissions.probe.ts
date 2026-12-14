// Standalone child: keep testing/host initialization out of its module graph.
import { Fs } from '@sys/fs';
import { Json } from '@sys/std/json';

export async function readText(path: string) {
  const result = await Fs.readText(path);
  if (result.data === undefined) throw result.error ?? new Error(`No text at ${path}`);
  return result.data;
}

async function permitted(operation: () => Promise<unknown>) {
  try {
    await operation();
    return true;
  } catch (cause) {
    if (cause instanceof Deno.errors.NotCapable) return false;
    throw cause;
  }
}

async function observe(path: string, payload: string) {
  const read = await permitted(() => readText(path));
  // Replace the exact target. Fs.write would first require access to its parent and a stat.
  await Fs.write(payload, 'child wrote this file', { throw: true });
  const write = await permitted(() => Fs.rename(payload, path));
  return { read, write };
}

async function granted(name: 'read' | 'write' | 'ffi', path: string) {
  return (await Deno.permissions.query({ name, path })).state === 'granted';
}

if (import.meta.main) {
  const paths = Deno.args.slice(-9);
  const [read, write, context, sibling, parent, ffi, ffiSibling, temp, laterTemp] = paths;
  const bundle = Deno.args[Deno.args.indexOf('--append-system-prompt') + 1];
  const payload = Fs.join(Fs.cwd(), 'write-probe.txt');
  const files = [];
  for (const path of [read, write, context, sibling]) files.push(await observe(path, payload));
  const observation = {
    files,
    bundle: await readText(bundle),
    parent: [await granted('read', parent), await granted('write', parent)],
    ffi: [await granted('ffi', ffi), await granted('ffi', ffiSibling)],
    temp: [await observe(temp, payload), await observe(laterTemp, payload)],
  };
  console.log(Json.stringify(observation, 0));
}
