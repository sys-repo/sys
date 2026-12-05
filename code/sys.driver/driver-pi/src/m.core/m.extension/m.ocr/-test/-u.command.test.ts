import { describe, expect, it } from '../../../../-test.ts';
import { Ocr } from '../mod.ts';
import { captureOutput, runBudgetedCommand } from '../tmpl/u.command.ts';
import { interruptedStdout, ocrExecutables } from './u.fixture.generated.ts';

type Capture = Parameters<typeof captureOutput>[1];
const broken = interruptedStdout(new Uint8Array([1]));
const stopped = {
  ...broken, outcome: 'failed', termination: { ...broken.termination, reason: 'timeout' },
  failures: [{ phases: ['stdin:settle'], error: new Error('writer still pending') }],
} as const;
const exited = {
  ...broken, outcome: 'exited', code: 7, text: { stdout: '', stderr: 'invalid page tree' },
  termination: { reason: null, actions: [] },
} as const;
const cases: readonly [Capture, readonly string[]][] = [
  [exited, ['exit code 7', 'invalid page tree']],
  [stopped, ['timeout budget', 'stdin:settle', 'writer still pending']],
  [broken, ['complete binary output', 'stdout:read']],
  [{ ...broken, stdoutTruncated: true, failures: [{ phases: ['stdout:overflow'], error: 'cap' }] }, ['stdout limit']],
  [{ ...broken, outcome: 'cancelled', termination: { reason: 'cancelled', actions: [] } }, ['cancelled']],
  [{ ...broken, outcome: 'timed-out', termination: { reason: 'timeout', actions: [] } }, ['timeout budget']],
];

describe('PDF command adapter', () => {
  it('refuses binary bytes without losing the exit, stop reason or independent failure phase', async () => {
    const policy = Ocr.resolveExtensionPolicy({
      cwd: { invoked: '/', git: '/' },
      policy: Ocr.Resolve.policy({ pdf: { enabled: true } }),
      executables: ocrExecutables(),
    });
    for (const [out, reasons] of cases) {
      const res = await runBudgetedCommand({
        policy, deadline: Date.now() + 5000, label: 'pdftoppm', cmd: policy.executables.pdftoppm,
        args: [], binaryStdout: { maxBytes: 1 },
        command: async (args) => {
          const output = captureOutput(args, out);
          expect(output.stdoutBytes).to.eql(undefined);
          return output;
        },
      });
      expect(res.ok).to.eql(false);
      for (const reason of reasons) expect(!res.ok && res.reason).to.include(reason);
    }
  });
});
