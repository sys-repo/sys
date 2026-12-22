// Run via `deno task test:process` so only the child changes its exit status.
import { describe, expect, it, Time } from '../../-test.ts';
import { Process } from '../mod.ts';
import { ProcessTest } from './u.fixture.ts';

if (import.meta.main) {
  await Process.main(async (argv) => {
    const mode = argv.shift();
    if (mode === 'fail') throw new Error(`entry point failed: ${argv[0]}`);
    await using cleanup = new AsyncDisposableStack();
    cleanup.defer(async () => {
      await Time.delay(1);
      Process.stdout.write('cleaned:');
    });
    return 7;
  });

  // A second call observes the original arguments and can preserve or replace the status.
  await Process.main((argv) => {
    Process.stdout.write(argv.join('|'));
    if (argv[0] === 'reset') return 0;
  });
} else {
  describe('Process.main', () => {
    it('async completion → fresh raw arguments and void preserves the exit code', async () => {
      const result = await child('keep', '--flag=007', '', '--', 'two words');
      expect(result.code, result.text.stderr).to.eql(7);
      expect(result.text.stdout).to.eql('cleaned:keep|--flag=007||--|two words');
    });

    it('explicit zero → replace an earlier nonzero status', async () => {
      const result = await child('reset');
      expect(result.code, result.text.stderr).to.eql(0);
      expect(result.text.stdout).to.eql('cleaned:reset');
    });

    it('throw or rejection → preserve the original error', async () => {
      const error = new Error('task failed');
      const thrown = await ProcessTest.catchError(() =>
        Process.main(() => {
          throw error;
        })
      );
      const rejected = await ProcessTest.catchError(() =>
        Process.main(() => Promise.reject(error))
      );
      expect(thrown).to.equal(error);
      expect(rejected).to.equal(error);
    });

    it('uncaught failure → host reports the error and stops the script', async () => {
      const result = await child('fail', 'sentinel');
      expect(result.success).to.eql(false);
      expect(result.text.stderr).to.include('entry point failed: sentinel');
      expect(result.text.stdout).to.eql('');
    });
  });
}

async function child(...argv: string[]) {
  const result = await Process.capture({
    args: ['run', '--cached-only', '--no-prompt', import.meta.filename!, ...argv],
    maxStdoutBytes: 1_024,
    maxStderrBytes: 4_096,
    executionTimeout: 10_000,
  });
  expect(result.outcome, result.text.stderr).to.eql('exited');
  return result;
}
