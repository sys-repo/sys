import { describe, expect, it } from '../../../../-test.ts';
import { Fs, type t } from '../common.ts';
import { Ocr } from '../mod.ts';
import type { CommandRunner } from '../tmpl/t.ts';
import { importGenerated, interruptedStdout, ocrExecutables } from './u.fixture.generated.ts';

// Complete grayscale PNGs, each one row high (8-bit pixels, filter 0).
const PNG =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR4nGNgAAAAAgABSK+kcQAAAABJRU5ErkJggg==';
const EDGE_PNG = {
  4095:
    'iVBORw0KGgoAAAANSUhEUgAAD/8AAAABCAAAAACnA9O5AAAAG0lEQVR4nO3BAQ0AAADCoPdPbQ8HFAAAANC5ARAAAAFeJfDYAAAAAElFTkSuQmCC',
  4096:
    'iVBORw0KGgoAAAANSUhEUgAAEAAAAAABCAAAAAB7SjSgAAAAG0lEQVR4nO3BAQ0AAADCoPdPbQ8HFAAAANC7ARABAAESLzvkAAAAAElFTkSuQmCC',
  4097:
    'iVBORw0KGgoAAAANSUhEUgAAEAEAAAABCAAAAACUiF+eAAAAG0lEQVR4nO3BAQ0AAADCoPdPbQ8HFAAAANC9ARACAAHGMGagAAAAAElFTkSuQmCC',
} as const;
const METADATA = 'Pages: 4\nPage    2 size: 612 x 792 pts (letter)\n';

async function fixture() {
  const cwd = (await Fs.makeTempDir({ prefix: 'driver-pi.inspect.test.' })).absolute as t.StringDir;
  const source = Fs.join(cwd, 'scan.pdf');
  await Fs.write(source, '%PDF fixture', { throw: true });
  const { pdfinfo, pdftoppm } = ocrExecutables();
  const policy = Ocr.resolveExtensionPolicy({
    cwd: { invoked: cwd, git: cwd },
    policy: Ocr.Resolve.policy({ pdf: { enabled: true } }),
    executables: { pdfinfo, pdftoppm },
  });
  const mod = await importGenerated((await Ocr.write({ cwd, policy })).path);
  type Input = Parameters<typeof mod.__ocrPdfTest.inspectPdfPage>[0];
  const run = (overrides: Partial<Input>) =>
    mod.__ocrPdfTest.inspectPdfPage({
      cwd,
      policy,
      params: { path: 'scan.pdf', page: 2 },
      acceptsImages: true,
      ...overrides,
    });
  return {
    source,
    policy,
    run,
    captureCommand: mod.__ocrPdfTest.captureCommand,
    async [Symbol.asyncDispose]() {
      await Fs.remove(cwd);
    },
  };
}

function command(stdout = METADATA, bytes = Uint8Array.fromBase64(PNG)): CommandRunner {
  return async (input) =>
    input.binaryStdout
      ? { code: 0, stdout: '', stderr: '', stdoutBytes: bytes }
      : { code: 0, stdout, stderr: '' };
}

function never(): never {
  throw new Error('Unexpected process invocation.');
}

describe('Pi: generated PDF visual inspection', () => {
  it('renders exactly one physical page with no scratch directory or OCR', async () => {
    await using f = await fixture();
    const calls: Parameters<CommandRunner>[0][] = [];
    const result = await f.run({
      command: (input) => {
        calls.push(input);
        return command()(input);
      },
    });
    expect(calls.map((call) => call.cmd)).to.eql(['/ocr/bin/pdfinfo', '/ocr/bin/pdftoppm']);
    const selection = ['-f', '2', '-l', '2'];
    expect(calls[0].args).to.eql([...selection, f.source]);
    const render = ['-cropbox', '-scale-to', '2200', '-singlefile', '-png'];
    expect(calls[1].args).to.eql([...selection, ...render, f.source]);
    expect(calls[1].maxStdoutBytes).to.eql(4 * 1024 * 1024);
    expect(result.content).to.eql([{ type: 'image', mimeType: 'image/png', data: PNG }]);
    expect(result.details).to.eql({ ok: true, page: 2, width: 1, height: 1 });
    expect(await Fs.exists(f.policy.tmpRoot)).to.eql(false);
  });

  it('rejects missing page numbers, text-only models and protected paths before rendering', async () => {
    await using f = await fixture();
    const cases = [
      { params: { path: 'scan.pdf', page: NaN }, reason: 'physical page number' },
      { acceptsImages: false, reason: 'does not accept images' },
      { params: { path: '.pi/private.pdf', page: 2 }, reason: 'protected control/runtime paths' },
      { params: { path: '/outside/scan.pdf', page: 2 }, reason: 'outside configured readable' },
    ];
    for (const { reason, ...overrides } of cases) {
      const result = await f.run({ ...overrides, command: never });
      expect(result.isError).to.eql(true);
      expect(result.content[0]).to.eql({
        type: 'text',
        text: `PDF page could not be inspected: ${result.details.ok ? '' : result.details.reason}`,
      });
      expect(result.details.ok ? '' : result.details.reason).to.contain(reason);
    }
  });

  it('refuses unavailable or oversized page geometry before calling pdftoppm', async () => {
    await using f = await fixture();
    const cases = [
      ['Pages: 1\n', 'exceeds the PDF page count'],
      ['Pages: 4\nPage    1 size: 612 x 792 pts\n', 'Could not determine the size'],
      [METADATA.replace('792', '9000'), 'pixel inspection limit'],
    ];
    for (const [stdout, reason] of cases) {
      const result = await f.run({
        command: async (input) => input.binaryStdout ? never() : { code: 0, stdout, stderr: '' },
      });
      expect(result.details.ok ? '' : result.details.reason).to.contain(reason);
    }
  });

  it('admits the inclusive edge limit with rounding headroom and checks returned dimensions', async () => {
    await using f = await fixture();
    const policy = { ...f.policy, pdf: { ...f.policy.pdf, dpi: 72 } };
    const cases = [
      [4095, 4095, true],
      [4096, 4096, true],
      [4096, 4097, false],
      [4097, 4095, false],
    ] as const;
    for (const [points, width, accepted] of cases) {
      let renders = 0;
      const result = await f.run({
        policy,
        command: async (input) => {
          if (!input.binaryStdout) {
            return await command(METADATA.replace('792', String(points)))(input);
          }
          renders++;
          expect(input.args[input.args.indexOf('-scale-to') + 1]).to.eql('4095');
          return await command(METADATA, Uint8Array.fromBase64(EDGE_PNG[width]))(input);
        },
      });
      expect(result.details).to.include(accepted ? { ok: true, width, height: 1 } : { ok: false });
      expect(renders).to.eql(points > 4096 ? 0 : 1);
    }
  });

  it('rejects metadata from an interrupted pipe before rendering', async () => {
    await using f = await fixture();
    const prefix = new TextEncoder().encode(METADATA);
    const result = await f.run({
      command: (input) =>
        input.binaryStdout ? never() : f.captureCommand(input, interruptedStdout(prefix)),
    });
    expect(result.details.ok ? '' : result.details.reason).to.contain('complete page metadata');
  });

  it('drops bytes from an interrupted binary pipe even when the child exits zero', async () => {
    await using f = await fixture();
    const prefix = Uint8Array.fromBase64(PNG);
    const result = await f.run({
      command: async (input) => {
        if (!input.binaryStdout) return await command()(input);
        const captured = await f.captureCommand(input, interruptedStdout(prefix));
        expect(captured.code).to.eql(0);
        expect(captured.stdout).to.eql('');
        expect(captured.stdoutBytes).to.eql(undefined);
        expect(captured.stdoutTruncated).to.eql(false);
        return captured;
      },
    });
    expect(result.details.ok ? '' : result.details.reason).to.contain('complete binary output');
    expect(result.content.map((item) => item.type)).to.eql(['text']);
  });

  it('rejects incomplete, over-budget, or truncated images instead of attaching partial bytes', async () => {
    await using f = await fixture();
    const cases = [
      [{ stdoutTruncated: true }, 'stdout limit'],
      [{ stdoutBytes: new Uint8Array(4_000_000) }, 'attachment limit'],
      [{ stdoutBytes: Uint8Array.fromBase64(PNG).slice(0, -5) }, 'complete, bounded PNG'],
    ] as const;
    for (const [output, reason] of cases) {
      const result = await f.run({
        command: async (input) =>
          input.binaryStdout
            ? { code: 0, stdout: '', stderr: '', ...output }
            : { code: 0, stdout: METADATA, stderr: '' },
      });
      expect(result.content.map((item) => item.type)).to.eql(['text']);
      expect(result.details.ok ? '' : result.details.reason).to.contain(reason);
    }
  });

  it('uses the shared deadline and AbortSignal and returns no image on timeout or cancellation', async () => {
    await using f = await fixture();
    const controller = new AbortController();
    let metadataBudget = 0;
    const cancelled = await f.run({
      signal: controller.signal,
      command: async (input) => {
        expect(input.signal).to.equal(controller.signal);
        if (!input.binaryStdout) {
          metadataBudget = input.timeoutMs;
          return await command()(input);
        }
        expect(input.timeoutMs).to.be.at.most(metadataBudget);
        controller.abort();
        // Even if cancellation races a successful exit, the image must not escape.
        return await command()(input);
      },
    });
    expect(cancelled.details.ok ? '' : cancelled.details.reason).to.contain('cancelled');
    const expired = await f.run({
      command: async (input) =>
        input.binaryStdout
          ? { code: -1, stdout: '', stderr: '', timedOut: true }
          : await command()(input),
    });
    expect(expired.details.ok ? '' : expired.details.reason).to.contain('timeout budget');
    expect(await Fs.exists(f.policy.tmpRoot)).to.eql(false);
  });
});
