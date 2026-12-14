import { TerminalLink } from '@sys/cli/testing';
import { describe, expect, it, type t } from '../../../-test.ts';
import { c, Cli, Fs, HashFmt } from '../u.start/common.ts';
import type { Start } from '../u.start/u.gui/t.ts';
import { StartGuiPresentation } from '../u.start/u.gui/u.presentation.ts';
import { captureRootLink } from '../u.start/u.screen/u.render.serviceRow.ts';
import { START_GUI_SERVICE } from '../u.start/u.gui/u.service.ts';
import { DIST_DIGEST, GENERATION_DIR } from './u.fixture.start.gui.ts';

const STATUS: t.StringUrl = 'http://127.0.0.1:45000/0123456789abcdefghijklmnopqrstuvwxyzabcd';
const APPLICATION: t.StringUrl = 'http://127.0.0.1:45001';
const READY: Start.Gui.Presentation.State = Object.freeze({
  kind: 'ready',
  origin: APPLICATION,
  digest: DIST_DIGEST,
  directoryHref: Fs.Path.toFileUrl(GENERATION_DIR).href,
});

function render(
  state: Start.Gui.Presentation.State,
  overrides: Partial<Start.Gui.Presentation.RenderInput> = {},
): string {
  return StartGuiPresentation.toString({
    service: START_GUI_SERVICE.name,
    url: STATUS,
    manifestUrl: START_GUI_SERVICE.source.manifestUrl,
    recovery: START_GUI_SERVICE.recovery,
    state,
    keyboard: true,
    openWarning: false,
    viewport: { width: 100, height: 18 },
    ...overrides,
  });
}

describe('@sys/driver-pi start:gui screen rendering', () => {
  it('projects every finite state and keeps back unavailable on failure', () => {
    const states: readonly [Start.Gui.Presentation.State, string][] = [
      [Object.freeze({ kind: 'preparing' }), 'preparing'],
      [Object.freeze({ kind: 'starting-app-host' }), 'starting application host'],
      [READY, 'ready'],
      [
        Object.freeze({
          kind: 'failed',
          category: 'local-failure',
          safeEvidence: Object.freeze({ kind: 'local', operation: 'application-host' }),
        }),
        'failed: local-failure',
      ],
      [Object.freeze({ kind: 'stopping' }), 'stopping'],
    ];

    for (const [state, expected] of states) {
      const frame = Cli.stripAnsi(render(state));
      expect(frame).to.contain(expected);
      expect(frame).to.contain('quit');
      expect(frame.includes('← ctrl'), state.kind).to.eql(
        state.kind !== 'failed' && state.kind !== 'stopping',
      );
    }
  });

  it('shows admitted application, Dist directory, digest, and capability links only when ready', () => {
    const preparing = render(Object.freeze({ kind: 'preparing' }));
    const ready = render(READY);
    const text = Cli.stripAnsi(ready);

    expect(Cli.stripAnsi(preparing)).not.to.contain('content');
    expect(text).to.contain('content');
    expect(text).to.contain('sys.dist/v2');
    expect(text).to.contain(`digest:sha256:#${DIST_DIGEST.slice(-5)}`);
    expect(text).to.contain('http://localhost:45001');
    const manifest = new URL(START_GUI_SERVICE.source.manifestUrl);
    const directory = Fs.Path.toFileUrl(GENERATION_DIR);
    expect(TerminalLink.label(ready, manifest)).to.eql(c.underline(HashFmt.digest(DIST_DIGEST)));
    expect(TerminalLink.label(ready, directory)).to.eql(c.underline(c.gray('dist/')));
    expect(TerminalLink.label(preparing, manifest)).to.eql(undefined);
    expect(TerminalLink.label(preparing, directory)).to.eql(undefined);
    for (const width of [37, 100]) {
      const frame = render(READY, { viewport: { width, height: 18 } });
      for (const [field, href] of [['open', STATUS], ['app', APPLICATION]]) {
        const row = frame.split('\n').find((row) =>
          Cli.stripAnsi(row).trimStart().startsWith(field)
        ) ?? '';
        const label = Cli.stripAnsi(TerminalLink.label(row, new URL(href)) ?? '');
        const value = Cli.stripAnsi(row).trim().slice(field.length).trimStart();
        expect(label).not.to.eql('');
        expect(label).to.eql(value.replace(/ \(capability\)$/, ''));
        expect(row).not.to.contain('\x1b[4m');
      }
    }
  });

  it('renders content-pin refusal and exact recovery copy without inventing document checksums', () => {
    const failed: Start.Gui.Presentation.State = Object.freeze({
      kind: 'failed',
      category: 'artifact-refused',
      safeEvidence: Object.freeze({
        kind: 'materialization',
        stage: 'manifest-admission',
        reason: 'pin-mismatch',
        cleanup: 'not-needed',
      }),
    });
    const exact = Cli.stripAnsi(render(failed));
    const forged = Cli.stripAnsi(render(failed, {
      recovery: Object.freeze({ ...START_GUI_SERVICE.recovery }),
    }));

    expect(exact).to.contain('manifest-admission · pin-mismatch · cleanup:not-needed');
    expect(exact).not.to.contain('expected');
    expect(exact).not.to.contain('received');
    expect(exact).to.contain(START_GUI_SERVICE.recovery.contentPinRefused);
    expect(exact).to.contain('Driver Pi README: Local GUI workflow — source-checkout launcher');
    expect(exact).not.to.contain('then relaunch');
    expect(forged).not.to.contain(START_GUI_SERVICE.recovery.contentPinRefused);
  });

  it('repair guidance scopes recovery to the source checkout and stopped owners', () => {
    const failed: Start.Gui.Presentation.State = {
      kind: 'failed',
      category: 'repair-required',
      safeEvidence: { kind: 'local', operation: 'release-owner' },
    };
    const frame = Cli.stripAnsi(render(failed, { viewport: { width: 160, height: 18 } }));
    expect(frame).not.to.contain('Run deno task reset');
    expect(frame).to.contain('Stop GUI/store owners');
    expect(frame).to.contain('Driver Pi README: Reset (source-checkout only)');
  });

  it('keeps source failures actionable and browser-open warnings nonfatal', () => {
    const failed: Start.Gui.Presentation.State = Object.freeze({
      kind: 'failed',
      category: 'source-unavailable',
      safeEvidence: Object.freeze({
        kind: 'materialization',
        stage: 'manifest-fetch',
        reason: 'resource-failure',
        cleanup: 'pending',
      }),
    });
    const output = render(failed, { openWarning: true });
    const frame = Cli.stripAnsi(output);

    expect(frame).to.contain('failed: source-unavailable');
    expect(frame).to.contain('manifest-fetch · resource-failure · cleanup:pending');
    expect(frame).to.contain('Check access to the configured source');
    expect(frame).to.contain('browser did not open; use launch URL');
    expect(frame).to.contain('http://localhost:45000');
    expect(Cli.stripAnsi(TerminalLink.label(output, new URL(STATUS)) ?? '')).to.eql(
      STATUS.replace('127.0.0.1', 'localhost'),
    );
  });

  it('bounds every visible row and rejects malformed viewport authority', () => {
    for (const width of [1, 12, 22, 37, 80]) {
      const frame = render(READY, { viewport: { width, height: 8 } });
      for (const row of frame.split('\n')) {
        expect(Cli.Fmt.Text.Width.measure(row), `width:${width}`).to.be.at.most(width);
      }
      expect(frame.split('\n').length).to.be.at.most(7);
    }

    expect(() => render(READY, { viewport: { width: -1, height: 8 } })).to.throw();
    expect(() => render(READY, { viewport: { width: 80.5, height: 8 } })).to.throw();
  });

  it('admits only exact absolute development roots as file links', () => {
    const root = captureRootLink(GENERATION_DIR);
    expect(root?.text).to.eql(GENERATION_DIR);
    expect(root?.href).to.eql(Fs.Path.toFileUrl(GENERATION_DIR).href);
    expect(captureRootLink('relative')).to.eql(undefined);
    expect(captureRootLink(`${GENERATION_DIR}\nsecret`)).to.eql(undefined);
  });
});
