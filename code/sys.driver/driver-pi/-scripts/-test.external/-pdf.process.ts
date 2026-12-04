import { describe, expect, Fs, it, Str } from '../common.ts';
import { runDenoCommand } from '../../src/m.core/m.extension/m.ocr/tmpl/u.command.ts';

// Test the actual producer and pipe owners under the existing deno-only process grant.
// No PDF native dependencies, host launch, or model are involved in this proof.
describe('PDF binary command capture', () => {
  it('delivers complete stdout at the exact byte limit without also decoding it as text', async () => {
    const input = { cmd: 'deno', args: ['--version'], timeoutMs: 5_000, maxStderrBytes: 128 };
    const text = await runDenoCommand({ ...input, maxStdoutBytes: 1024 });
    expect(text.code).to.eql(0);
    expect(text.stdout).to.match(/^deno /);
    const expected = new TextEncoder().encode(text.stdout);
    const binary = await runDenoCommand({ ...input, maxStdoutBytes: expected.length, binaryStdout: true });
    expect(binary.code).to.eql(0);
    expect(binary.stdout).to.eql('');
    expect(binary.stdoutBytes).to.eql(expected);
  });

  it('settles a live producer and drops partial output on overflow and timeout', async () => {
    const dir = (await Fs.makeTempDir({ dir: '.tmp', prefix: 'pdf-process.' })).absolute;
    try {
      const producer = Fs.join(dir, 'producer.ts');
      await Fs.write(producer, Str.dedent(`
        console.error('producer started');
        console.log('0123456789abcdef');
        setInterval(() => {}, 1000);
      `), { throw: true });
      for (const [limit, timeoutMs] of [[8, 10_000], [32, 1_500]]) {
        const result = await runDenoCommand({
          cmd: 'deno',
          args: ['run', '--no-config', '--no-prompt', producer],
          binaryStdout: true,
          maxStdoutBytes: limit,
          maxStderrBytes: 128,
          timeoutMs,
        });
        expect(result.stderr).to.contain('producer started');
        expect(result.stdoutTruncated).to.eql(limit === 8);
        expect(result.timedOut).to.eql(limit === 8 ? undefined : true);
        expect(result.code).not.to.eql(0);
        expect(result.stdout).to.eql('');
        expect(result.stdoutBytes).to.eql(undefined);
      }
    } finally {
      await Fs.remove(dir);
    }
  });
});
