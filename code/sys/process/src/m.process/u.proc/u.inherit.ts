import type { t } from '../common.ts';
import { asCommand } from '../u/u.ts';

/**
 * Run a command with stdio inherited from the current terminal.
 */
export const inherit: t.Process.Lib['inherit'] = async (config) => {
  const command = asCommand(config, {
    stdin: 'inherit',
    stdout: 'inherit',
    stderr: 'inherit',
  });

  const child = command.spawn();
  const status = await child.status;

  // Pass through Deno status as-is (including signal exits).
  return {
    code: status.code,
    success: status.success,
    signal: status.signal,
  };
};

/** Run inherited commands in order, stopping on the first nonzero exit or rejection. */
export const inheritSequence: t.Process.Lib['inheritSequence'] = (commands) =>
  inheritSequenceWith(commands, inherit);

/** Package-internal invocation seam for sequencing tests. */
export async function inheritSequenceWith(
  commands: readonly t.Process.InvokeArgs[],
  inheritOne: t.Process.Lib['inherit'],
): Promise<number> {
  for (const command of commands) {
    const { code } = await inheritOne(command);
    if (code !== 0) return code;
  }
  return 0;
}
