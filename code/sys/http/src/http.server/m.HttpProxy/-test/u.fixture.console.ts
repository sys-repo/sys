/** Capture console.info only for the duration of the async operation. */
export async function captureInfo<T>(run: () => Promise<T>) {
  const output: string[] = [];
  const original = console.info;
  console.info = (...args: unknown[]) => output.push(args.map(String).join(' '));
  try {
    return { value: await run(), output };
  } finally {
    console.info = original;
  }
}
