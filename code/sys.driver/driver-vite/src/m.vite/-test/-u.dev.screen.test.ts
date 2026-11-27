import {
  c,
  Cli,
  describe,
  expect,
  HashFmt,
  it,
  Path,
  stripAnsi,
  type t,
  Time,
} from '../../-test.ts';
import { DevOutputLog } from '../u.dev/u.output.ts';
import { READY_LAYOUT, readyRowBudget } from '../u.dev/u.screen.layout.ts';
import { DevScreen } from '../u.dev/u.screen.ts';
import { paths, pkg, processEvent } from './u.fixture.dev.ts';

const HASH = `sha256-${'88f8e3e041df504c3177b35ad742f4aebf99951a0c832fb64c1e1b2edef'}ccd11`;
const RENDERED_AT = 1_750_000_000_000 as t.UnixTimestamp;
const STARTING_DEV_SERVER = 'starting dev server…';

describe('DevScreen', () => {
  describe('reporter policy', () => {
    it('normalizes configured visible-log limits', () => {
      expect(DevScreen.logLines(undefined)).to.eql(10);
      expect(DevScreen.logLines('3')).to.eql(3);
      expect(DevScreen.logLines(-1)).to.eql(0);
      expect(DevScreen.logLines(10_000)).to.eql(200);
    });

    it('resolves explicit and automatic modes with raw safety fallbacks', () => {
      expect(DevScreen.resolveReporter('raw', { isInteractive: () => true })).to.eql('raw');
      expect(DevScreen.resolveReporter('screen', { hasPkg: true, isInteractive: () => false })).to
        .eql('screen');
      expect(DevScreen.resolveReporter('screen', { isInteractive: () => true })).to.eql('raw');
      expect(DevScreen.resolveReporter('auto', { hasPkg: true, isInteractive: () => true })).to.eql(
        'screen',
      );
      expect(DevScreen.resolveReporter('auto', { hasPkg: true, isInteractive: () => false })).to
        .eql('raw');
      expect(
        DevScreen.resolveReporter('auto', {
          silent: true,
          hasPkg: true,
          isInteractive: () => true,
        }),
      ).to.eql('raw');
    });
  });

  describe('shared frame constraints', () => {
    it('preserves version before package scope under horizontal pressure', () => {
      const pkgName = '@sys/ui-components';
      const unscoped = 'ui-components';
      const version = '0.0.319';
      const scopedWithVersionWidth = pkgName.length + 1 + version.length;
      const unscopedWithVersionWidth = unscoped.length + 1 + version.length;
      const header = (width: number) =>
        stripAnsi(DevScreen.toString({
          identity: { name: pkgName, version },
          paths: paths(),
          url: 'http://localhost:1234/',
          lines: [],
          ...frame(width),
        })).split('\n')[0];

      expect(header(scopedWithVersionWidth).startsWith(pkgName)).to.eql(true);
      expect(header(scopedWithVersionWidth).endsWith(version)).to.eql(true);

      const unscopedWithVersion = header(scopedWithVersionWidth - 1);
      expect(unscopedWithVersion.startsWith(unscoped)).to.eql(true);
      expect(unscopedWithVersion.endsWith(version)).to.eql(true);

      expect(header(unscopedWithVersionWidth - 1)).to.eql(pkgName);
      expect(header(pkgName.length - 1)).to.eql(unscoped);

      const tight = header(8);
      expect(Cli.Fmt.Text.Width.measure(tight)).to.eql(8);
      expect(tight).to.not.include('@sys');
      expect(tight).to.include('…');
    });

    it('uses the shared green application header in startup and ready frames', () => {
      const pkgName = '@sys/ui-components';
      const version = '0.0.319';
      const packageInfo = { name: pkgName, version };
      const width = 80;
      const args = {
        identity: packageInfo,
        dist: dist(),
        paths: paths(),
        url: 'http://localhost:1234/',
        lines: [],
        ...frame(width, 40),
      };
      const ready = DevScreen.toString(args);
      const startup = DevScreen.startupToString({ ...args, spinner: '⠋' });
      const expectedHeaderRows = Cli.Fmt.Header.rows({ pkg: packageInfo, width, tone: 'green' });
      const [rawHeader = ''] = ready.split('\n');

      expect(ready.split('\n').slice(0, 2)).to.eql(expectedHeaderRows);
      expect(startup.split('\n').slice(0, 2)).to.eql(expectedHeaderRows);
      expect(stripAnsi(rawHeader).startsWith(pkgName)).to.eql(true);
      expect(stripAnsi(rawHeader).endsWith(version)).to.eql(true);
      expect(rawHeader).to.include(c.bold(c.green(pkgName)));
      expect(rawHeader).to.include(c.dim(c.green(version)));
    });

    it('formats service URLs through the canonical CLI formatter', () => {
      const href = 'http://127.0.0.1:1234/';
      const expected = Cli.Fmt.ServiceUrl.format(
        { href: href as t.StringUrl },
        { origin: 'highlight', ipv4Loopback: 'exact' },
      );
      const raw = DevScreen.toString({
        identity: pkg(),
        paths: paths(),
        url: href,
        lines: [],
        ...frame(80),
      });

      expect(raw).to.include(`${c.cyan('⦿')}  ${expected}`);
    });

    it('preserves empty URL delimiters without restoring user info to the ready display', () => {
      const render = (url: string) =>
        stripAnsi(DevScreen.toString({
          identity: pkg(),
          paths: paths(),
          url,
          lines: [],
          ...frame(80),
        }));
      const origin = 'http://127.0.0.1:1234';
      for (const suffix of ['/?', '/#', '/?#', '/?#section', '/?q=x#']) {
        const href = `${origin}${suffix}`;
        expect(render(href).split('\n').map((row) => row.trim())).to.include(`⦿  ${href}`);
      }

      const withUserInfo = render('http://fixture-user:fixture-pass@127.0.0.1:1234/?#');
      expect(withUserInfo).to.include(`${origin}/`);
      expect(withUserInfo).not.to.include('fixture-');
      expect(withUserInfo).not.to.include('⦿');
    });

    it('renders one compound identity across startup, ready, and width pressure', () => {
      const packageName = '@sys/driver-pi';
      const subpath = 'ui/preview';
      const identity = { root: { name: packageName, version: '0.0.128' }, subpath };
      const render = (width: number) => {
        const args = {
          identity,
          paths: paths(),
          url: 'http://localhost:1234/',
          lines: [],
          ...frame(width),
        };
        return {
          ready: DevScreen.toString(args).split('\n')[0] ?? '',
          startup: DevScreen.startupToString({ ...args, spinner: '⠋' }).split('\n')[0] ?? '',
        };
      };

      const wide = render(80);
      const tight = render(18);
      const styled = `${c.bold(c.green(packageName))}${c.dim(c.green(`/${subpath}`))}`;
      expect(wide.ready).to.include(styled);
      expect(wide.startup).to.eql(wide.ready);
      expect(stripAnsi(wide.ready).startsWith(`${packageName}/${subpath}`)).to.eql(true);
      expect(tight.startup).to.eql(tight.ready);
      expect(Cli.Fmt.Text.Width.measure(tight.ready)).to.eql(18);
      expect(stripAnsi(tight.ready)).to.include('preview');
      expect(tight.ready).to.include(c.dim(c.green('/preview')));
    });

    it('uses compact rail space before middle-ellipsizing metadata values', () => {
      const basePaths = paths();
      const customPaths = {
        ...basePaths,
        app: {
          ...basePaths.app,
          entry: 'src/very/deep/routes/index.html',
          outDir: 'dist/generated/very/deep/pkg',
        },
      };
      const width = 30;
      const text = stripAnsi(DevScreen.toString({
        identity: pkg(),
        paths: customPaths,
        url: 'http://localhost:12345/',
        lines: [],
        ...frame(width, 40),
      }));
      const rows = text.split('\n');
      const urlLine = rows.find((line) => line.includes('http://')) ?? '';
      const inputLine = rows.find((line) => line.includes('input')) ?? '';
      const outputLine = rows.find((line) => line.includes('output')) ?? '';

      expectRowsBounded(text, width);
      expect(urlLine.trim()).to.eql('⦿  http://localhost:12345/');
      expect(inputLine).to.include('src/');
      expect(inputLine).to.include('…');
      expect(inputLine).to.include('.html');
      expect(outputLine).to.include('dist/');
      expect(outputLine).to.include('…');
      expect(outputLine).to.include('/pkg');
    });

    it('bounds every row below the metadata label width', () => {
      const output = DevOutputLog.create({ maxLines: 5 });
      output.push(processEvent('stdout', 'VITE ready in 1234 ms\n'));
      const width = 8;
      const raw = DevScreen.toString({
        identity: pkg(),
        paths: paths(),
        url: 'http://localhost:12345/',
        lines: output.lines(),
        logLines: 1,
        ...frame(width, 40),
      });

      expectRowsBounded(raw, width);
    });

    it('bounds the complete frame to the supplied terminal height', () => {
      const output = DevOutputLog.create({ maxLines: 5 });
      output.push(processEvent('stdout', 'one\n'));
      output.push(processEvent('stdout', 'two\n'));
      output.push(processEvent('stderr', 'warn\n'));

      const text = stripAnsi(DevScreen.toString({
        identity: pkg(),
        paths: paths(),
        url: 'http://localhost:1234/',
        lines: output.lines(),
        logLines: 10,
        ...frame(24, 11),
      }));

      expect(text.split('\n').length).to.eql(10);
      expect(text).to.not.include(' out  one');
      expect(text).to.not.include(' out  two');
      expect(text).to.include(' err  warn');
    });

    it('marks a clipped URL only when a source cell survives', () => {
      const render = (width: number) =>
        DevScreen.toString({
          identity: pkg(),
          paths: paths(),
          url: 'http://localhost:1234/',
          lines: [],
          ...frame(width),
        });
      const omitted = render(5);
      const clipped = render(6);
      const omission = c.dim(c.gray('…'));

      expect(render(4)).not.to.include('⦿');
      expect(stripAnsi(omitted).split('\n')).to.include('    …');
      expect(omitted).not.to.include('⦿');
      expect(omitted.split('\n')).to.include(`    ${omission}`);
      expect(stripAnsi(clipped).split('\n')).to.include(' ⦿  h…');
      expect(clipped.split('\n')).to.include(` ${c.cyan('⦿')}  h${omission}`);
    });

    it('keeps startup and ready output physically bounded in tiny viewports', () => {
      for (const width of [0, 1, 8]) {
        for (const height of [0, 1, 2, 3, 4, 5]) {
          const args = {
            identity: pkg(),
            paths: paths(),
            url: 'http://localhost:1234/',
            lines: [],
            ...frame(width, height),
          };
          const startup = DevScreen.startupToString({ ...args, spinner: '⠋' });
          const ready = DevScreen.toString(args);

          expect(physicalRows(startup) <= height).to.eql(true);
          expect(physicalRows(ready) <= height).to.eql(true);
          expectRowsBounded(startup, width);
          expectRowsBounded(ready, width);
        }
      }
    });
  });

  describe('ready frame', () => {
    it('moves the footer handoff when only the preferred tail changes', () => {
      const budget = { room: 6, wanted: 12, footerRows: 2 };
      expectBudget({ ...budget, preferredTailRows: 2 }, { logRows: 4, showFooter: true });
      expectBudget({ ...budget, preferredTailRows: 7 }, { logRows: 6, showFooter: false });
    });

    it('budgets against actual demand and actual footer cost', () => {
      const budget = { room: 4, wanted: 12, footerRows: 2, preferredTailRows: 3 };
      expectBudget({ ...budget, wanted: 2 }, { logRows: 2, showFooter: true });
      expectBudget({ ...budget, wanted: 0 }, { logRows: 0, showFooter: true });
      expectBudget({ ...budget, footerRows: 0 }, { logRows: 4, showFooter: false });
      expectBudget({ ...budget, room: 0 }, { logRows: 0, showFooter: false });
    });

    it('shrinks the tail before hiding shortcuts without bringing older rows back', () => {
      const width = 80;
      const { preferredTailRows } = READY_LAYOUT;
      const logLines = DevScreen.logLines(preferredTailRows + 3);
      const output = DevOutputLog.create({ maxLines: logLines });
      for (let current = 1; current <= logLines; current++) {
        output.push(processEvent('stdout', `line-${current}\n`));
      }
      const lines = output.lines();
      const render = (height: number) => {
        const text = stripAnsi(DevScreen.toString({
          identity: pkg(),
          paths: paths(),
          url: 'http://localhost:1234/',
          lines,
          logLines,
          ...frame(width, height),
        }));
        const rows = text.split('\n');
        return {
          text,
          log: rows.flatMap((row) => row.match(/\bline-\d+$/) ?? []),
          footer: rows.at(-1)?.includes('open: o') ?? false,
          dividers: rows.filter((row) => row === '┄'.repeat(width)).length,
        };
      };

      const heights = Array.from({ length: logLines + 20 }, (_, index) => index + 1);
      const grown = heights.map(render);
      const handoff = grown.findIndex((frame) => frame.footer);
      const withFooter = grown[handoff];
      const withoutFooter = grown[handoff - 1];
      const wanted = lines.map((line) => line.text);
      const protectedTail = wanted.slice(Math.max(0, wanted.length - preferredTailRows));
      expect(withFooter.log).to.eql(protectedTail);
      expect(withoutFooter.log).to.eql(protectedTail);
      expect(withFooter.text).to.include('quit: q');
      expect(withoutFooter.text).to.not.include('quit: q');
      expect(withFooter.dividers).to.eql(withoutFooter.dividers + 1);

      const shrunk = [...heights].reverse().map(render);
      expect(shrunk).to.eql([...grown].reverse());
      expect(shrunk.at(0)?.log).to.eql(wanted);
      expect(shrunk.at(-1)?.log).to.eql([]);
      let previous = wanted;
      for (const { log } of shrunk) {
        expect(log).to.eql(previous.slice(Math.max(0, previous.length - log.length)));
        previous = log;
      }
    });

    it('renders metadata followed by the configured visible-log tail', () => {
      const output = DevOutputLog.create({ maxLines: 5 });
      output.push(processEvent('stdout', 'one\n'));
      output.push(processEvent('stdout', 'two\n'));
      output.push(processEvent('stderr', 'warn\n'));

      const width = 24;
      const raw = DevScreen.toString({
        identity: pkg(),
        paths: paths(),
        url: 'http://localhost:1234/',
        lines: output.lines(),
        logLines: 2,
        ...frame(width),
      });
      const text = stripAnsi(raw);
      const rows = text.split('\n');
      const inputRow = rows.findIndex((line) => line.includes('input'));
      const outputRow = rows.findIndex((line) => line.includes('output'));
      const firstLogRow = rows.findIndex((line) => line.includes(' out  two'));

      expectRowsBounded(raw, width);
      expect(inputRow < outputRow).to.eql(true);
      expect(outputRow < firstLogRow).to.eql(true);
      expect(text).to.not.include(' 1  out  one');
      expect(text).to.include(' 2  out  two');
      expect(text).to.include(' 3  err  warn');
    });

    it('replaces producer ANSI with the renderer-owned white payload tone', () => {
      const producerTone = c.magenta(c.bold('UNPINNED'));
      const raw = DevScreen.toString({
        identity: pkg(),
        paths: paths(),
        url: 'http://localhost:1234/',
        lines: [{ sequence: 1, source: 'stdout', text: producerTone }],
        logLines: 1,
        ...frame(120),
      });
      const outputRow = raw.split('\n').find((line) => stripAnsi(line).includes('UNPINNED'));

      expect(outputRow).to.include(c.gray('1'));
      expect(outputRow).to.include(c.gray('out'));
      expect(outputRow).to.include(c.white('UNPINNED'));
      expect(outputRow).to.not.include(producerTone);
    });

    it('contracts and re-expands the visible tail without deleting retained output', () => {
      const output = DevOutputLog.create({ maxLines: 10 });
      for (const text of ['L1', 'L2', 'L3', 'L4', 'L5']) {
        output.push(processEvent('stdout', `${text}\n`));
      }
      const render = (height: number) => {
        const text = stripAnsi(DevScreen.toString({
          identity: pkg(),
          paths: paths(),
          url: 'http://localhost:1234/',
          lines: output.lines(),
          ...frame(15, height),
        }));
        return text.match(/\bL\d\b/g) ?? [];
      };

      expect(render(13)).to.eql(['L3', 'L4', 'L5']);
      expect(render(10)).to.eql([]);
      expect(render(11)).to.eql(['L5']);
      expect(render(13)).to.eql(['L3', 'L4', 'L5']);
      expect(output.lines().map((line) => line.text)).to.eql(['L1', 'L2', 'L3', 'L4', 'L5']);
    });

    it('switches the complete metadata rail at the narrow-width boundary', () => {
      for (const sequence of [1, 10, 100]) {
        for (const width of [79, 80, 81]) {
          const source: t.Process.StdStream = 'stdout';
          const args = {
            identity: pkg(),
            paths: paths(),
            url: 'http://localhost:1234/',
            lines: [{ sequence, source, text: `line-${sequence}` }],
            logLines: 1,
            ...frame(width),
          };
          const ready = stripAnsi(DevScreen.toString(args));
          const startup = stripAnsi(DevScreen.startupToString({ ...args, spinner: '⠋' }));
          const readyLines = ready.split('\n');
          const logLine = readyLines.find((line) => line.includes(`line-${sequence}`)) ?? '';
          const sourceColumn = logLine.indexOf('out');
          const contentColumn = logLine.indexOf(`line-${sequence}`);
          const metadataColumn = width <= 80 ? sourceColumn : contentColumn;

          for (const text of [ready, startup]) {
            const lines = text.split('\n');
            const urlLine = lines.find((line) => line.includes('http://localhost')) ?? '';
            const arrowLine = lines.find((line) => line.trim() === '↑') ?? '';
            const inputLine = lines.find((line) => line.includes('input')) ?? '';
            const outputLine = lines.find((line) => line.includes('output')) ?? '';

            expectRowsBounded(text, width);
            expect(urlLine.indexOf('http://localhost')).to.eql(metadataColumn);
            expect(arrowLine.indexOf('↑')).to.eql(metadataColumn);
            expect(inputLine.indexOf('input')).to.eql(metadataColumn);
            expect(outputLine.indexOf('output')).to.eql(metadataColumn);
          }

          expect(startup).not.to.include('⦿');
          expect(readyLines).to.include(
            `${' '.repeat(metadataColumn - 3)}⦿  http://localhost:1234/`,
          );
          expect(logLine).to.eql(` ${sequence}  out  line-${sequence}`);
          expect(readyLines[0].indexOf('0.0.0')).to.eql(width - '0.0.0'.length);
        }
      }
    });

    it('links the loaded output directory and digest to separate targets in both frames', () => {
      const customPaths = {
        cwd: '/tmp/pkg with spaces',
        app: { entry: 'src/index.html', outDir: 'dist/', base: './' },
      } as const;
      const args = {
        identity: pkg(),
        dist: dist(),
        paths: customPaths,
        url: 'http://x:1/',
        lines: [],
        ...frame(60, 40),
      };
      const manifestUrl = Path.toFileUrl(
        Path.resolve(customPaths.cwd, customPaths.app.outDir, 'dist.json'),
      );
      const directoryUrl = new URL('./', manifestUrl);
      const directoryLink = Cli.Fmt.hyperlink(c.gray('dist/'), directoryUrl, { underline: true });
      const digestLink = Cli.Fmt.hyperlink(HashFmt.digest(HASH), manifestUrl, { underline: true });
      const outputs = [
        DevScreen.startupToString({ ...args, spinner: '⠋' }),
        DevScreen.toString(args),
      ];

      expect(directoryUrl.href).to.include('pkg%20with%20spaces/dist/');
      expect(manifestUrl.href).to.include('pkg%20with%20spaces/dist/dist.json');
      for (const output of outputs) {
        const row = output.split('\n').find((line) => stripAnsi(line).includes('output')) ?? '';

        expect(row).to.include(directoryLink);
        expect(row).to.include(`${c.green('←')} ${digestLink} ${c.dim(c.gray('· 3d'))}`);
      }
    });

    it('keeps missing output directories plain and clipped loaded directories linked', () => {
      const customPaths = {
        cwd: '/tmp/pkg',
        app: {
          entry: 'src/index.html',
          outDir: 'dist/generated/very/deep/package/',
          base: './',
        },
      } as const;
      const manifestUrl = Path.toFileUrl(
        Path.resolve(customPaths.cwd, customPaths.app.outDir, 'dist.json'),
      );
      const directoryUrl = new URL('./', manifestUrl);
      const renderRow = (width: number, includeDist: boolean, startup = false) => {
        const args = {
          identity: pkg(),
          dist: includeDist ? dist() : undefined,
          paths: customPaths,
          url: 'http://x:1/',
          lines: [],
          ...frame(width, 40),
        };
        const output = startup
          ? DevScreen.startupToString({ ...args, spinner: '⠋' })
          : DevScreen.toString(args);
        return output.split('\n').find((line) => stripAnsi(line).includes('output')) ?? '';
      };
      const missing = renderRow(60, false);
      const clippedRows = [renderRow(24, true, true), renderRow(24, true)];

      expect(missing).to.not.include('\x1b]8;;');
      expect(missing).to.include(c.gray(customPaths.app.outDir));
      for (const row of clippedRows) {
        const label = hyperlinkLabel(row, directoryUrl);
        expect(label).to.not.eql(undefined);
        expect(stripAnsi(label ?? '')).to.include('…');
        expect(label?.startsWith('\x1b[4m\x1b[90m')).to.eql(true);
        expect(Cli.Fmt.Text.Width.measure(row) <= 24).to.eql(true);
      }
    });

    it('qualifies and wholly links every visible digest variant with build age', () => {
      const basePaths = paths();
      const customPaths = {
        ...basePaths,
        app: { ...basePaths.app, entry: 'x', outDir: 'dist/' },
      };
      const manifestUrl = Path.toFileUrl(
        Path.resolve(customPaths.cwd, customPaths.app.outDir, 'dist.json'),
      );
      const directoryUrl = new URL('./', manifestUrl);
      const directoryLink = Cli.Fmt.hyperlink(c.gray('dist/'), directoryUrl, { underline: true });
      const outputLine = (width: number, includeDist = true) => {
        const raw = DevScreen.toString({
          identity: pkg(),
          dist: includeDist ? dist() : undefined,
          paths: customPaths,
          url: 'http://x:1/',
          lines: [],
          ...frame(width, 40),
        });
        return raw.split('\n').find((line) => stripAnsi(line).includes('output')) ?? '';
      };

      const fullRaw = outputLine(60);
      const algorithmRaw = outputLine(44);
      const shortRaw = outputLine(37);
      const noneRaw = outputLine(31);
      const full = stripAnsi(fullRaw);
      const algorithm = stripAnsi(algorithmRaw);
      const short = stripAnsi(shortRaw);
      const none = stripAnsi(noneRaw);
      const missing = stripAnsi(outputLine(60, false));

      expect(full).to.include('dist/ ← digest:sha256:#ccd11 · 3d');
      expect(fullRaw).to.include(directoryLink);
      expect(fullRaw).to.include(
        Cli.Fmt.hyperlink(HashFmt.digest(HASH, { maxWidth: 20 }), manifestUrl, { underline: true }),
      );
      expect(fullRaw).to.include(c.dim(c.gray('· 3d')));
      expect(algorithm).to.include('dist/ ← sha256:#ccd11 · 3d');
      expect(algorithm).to.not.include('digest:');
      expect(algorithmRaw).to.include(directoryLink);
      expect(algorithmRaw).to.include(
        Cli.Fmt.hyperlink(HashFmt.digest(HASH, { maxWidth: 13 }), manifestUrl, { underline: true }),
      );
      expect(short).to.include('dist/ ← #ccd11 · 3d');
      expect(short).to.not.include('sha256');
      expect(shortRaw).to.include(directoryLink);
      expect(shortRaw).to.include(
        Cli.Fmt.hyperlink(HashFmt.digest(HASH, { maxWidth: 6 }), manifestUrl, { underline: true }),
      );
      expect(none).to.include('output   dist/');
      expect(none).to.not.include('←');
      expect(noneRaw).to.include(directoryLink);
      expect(missing).to.include('output   dist/');
      expect(missing).to.not.include('←');
      expect(missing).to.not.include('·');
      expect(Cli.Fmt.Text.Width.measure(full) <= 60).to.eql(true);
      expect(Cli.Fmt.Text.Width.measure(algorithm) <= 44).to.eql(true);
      expect(Cli.Fmt.Text.Width.measure(short) <= 37).to.eql(true);
      expect(Cli.Fmt.Text.Width.measure(none) <= 31).to.eql(true);
    });

    it('retains both targets while a long output directory clips across digest collapse', () => {
      const basePaths = paths();
      const customPaths = {
        ...basePaths,
        app: {
          ...basePaths.app,
          entry: 'x',
          outDir: `dist/${'nested/'.repeat(20)}`,
        },
      };
      const manifestUrl = Path.toFileUrl(
        Path.resolve(customPaths.cwd, customPaths.app.outDir, 'dist.json'),
      );
      const directoryUrl = new URL('./', manifestUrl);
      const variants = new Set<'algorithm' | 'full' | 'short'>();

      for (let width = 24; width <= 64; width++) {
        const raw = DevScreen.toString({
          identity: pkg(),
          dist: dist(),
          paths: customPaths,
          url: 'http://x:1/',
          lines: [],
          ...frame(width, 40),
        });
        const row = raw.split('\n').find((line) => stripAnsi(line).includes('output')) ?? '';
        const digest = hyperlinkLabel(row, manifestUrl);
        if (!digest) continue;

        const directory = hyperlinkLabel(row, directoryUrl);
        expect(directory).to.not.eql(undefined);
        expect(stripAnsi(directory ?? '')).to.include('…');
        expect(directory?.startsWith('\x1b[4m\x1b[90m')).to.eql(true);
        expect(Cli.Fmt.Text.Width.measure(row) <= width).to.eql(true);

        const label = stripAnsi(digest);
        if (label.startsWith('digest:')) variants.add('full');
        else if (label.startsWith('sha256:')) variants.add('algorithm');
        else if (label.startsWith('#')) variants.add('short');
      }

      expect([...variants].sort()).to.eql(['algorithm', 'full', 'short']);
    });

    it('clips renderer-stamped log rows to available cells without wrapping', () => {
      const output = DevOutputLog.create({ maxLines: 5 });
      output.push(
        processEvent(
          'stderr',
          'Warning the configuration file "file:///sample/project/deno.json" is long\n',
        ),
      );
      output.push(
        processEvent(
          'stdout',
          '2:08:13 pm [vite] (client) page reload ui.react/ui/Prose.Markdown/-spec/common-界.ts\n',
        ),
      );

      const width = 50;
      const raw = DevScreen.toString({
        identity: pkg(),
        paths: paths(),
        url: 'http://localhost:1234/',
        lines: output.lines(),
        logLines: 2,
        ...frame(width),
      });
      const text = stripAnsi(raw);
      const allRows = text.split('\n');
      const logRow = /^\s+\d+ {2}(?:err|out) {2}/;
      const rows = allRows.filter((line) => logRow.test(line));
      const rawRows = raw.split('\n').filter((line) => logRow.test(stripAnsi(line)));

      expect(rows.length).to.eql(2);
      rows.forEach((line) => {
        expect(line.startsWith(' ')).to.eql(true);
        expect(Cli.Fmt.Text.Width.measure(line)).to.eql(width - 1);
      });
      expect(allRows[1]).to.eql('━'.repeat(width));
      expect(allRows).to.include('┄'.repeat(width));
      expect(rows[0]).to.include('…');
      expect(rows[0]).to.include('deno.json');
      expect(rows[1]).to.include('common-界.ts');
      const firstPayload = (rows[0] ?? '').replace(logRow, '');
      expect(firstPayload).to.not.eql('');
      expect(rawRows[0]).to.include(c.white(firstPayload));
    });

    it('keeps the child lane bounded below the log-prefix width', () => {
      const output = DevOutputLog.create({ maxLines: 1 });
      output.push(processEvent('stdout', 'a long retained log value\n'));
      const render = (width: number) =>
        stripAnsi(DevScreen.toString({
          identity: pkg(),
          paths: paths(),
          url: 'http://localhost:1234/',
          lines: output.lines(),
          logLines: 1,
          ...frame(width, 40),
        }));

      for (const width of [0, 1]) expectRowsBounded(render(width), width);
      for (const width of [2, 8]) {
        const logRow = render(width).split('\n').at(-1) ?? '';
        expect(Cli.Fmt.Text.Width.measure(logRow)).to.eql(width - 1);
      }
    });

    it('bottom-docks complete keyboard controls and omits them under width or height pressure', () => {
      const render = (width: number, height: number) =>
        DevScreen.toString({
          identity: pkg(),
          paths: paths(),
          url: 'http://localhost:1234/',
          lines: [],
          ...frame(width, height),
        });
      const wide = render(120, 40);
      const wideLines = stripAnsi(wide).split('\n');
      const compact = render(25, 40);
      const compactLines = stripAnsi(compact).split('\n');
      const omitted = stripAnsi(render(15, 40));
      const short = stripAnsi(render(120, 10));
      const output = DevOutputLog.create({ maxLines: 1 });
      output.push(processEvent('stdout', 'retained-under-pressure\n'));
      const pressured = stripAnsi(DevScreen.toString({
        identity: pkg(),
        paths: paths(),
        url: 'http://localhost:1234/',
        lines: output.lines(),
        logLines: 1,
        ...frame(120, 11),
      }));

      expectRowsBounded(wide, 120);
      expect(wide.split('\n').at(-2)).to.eql(
        c.dim(c.gray(Cli.Fmt.hr({ width: 120, weight: 'dashed' }))),
      );
      expect(wideLines.at(-2)).to.eql('┄'.repeat(120));
      for (const frame of [wide, compact]) {
        const footer = frame.split('\n').at(-1);
        expect(footer).to.include(c.dim(c.gray('open:')));
        expect(footer).to.include(c.bold(c.cyan('o')));
        expect(footer).to.include(c.bold(c.white('q')));
      }
      expect(wideLines.at(-1)).to.include('open: o (browser)');
      expect(wideLines.at(-1)).to.include('quit: q');
      expect(compactLines.at(-1)).to.eql('open: o           quit: q');
      expect(compactLines.at(-1)).to.not.include('(browser)');
      expect(omitted).to.not.include('open:');
      expect(omitted).to.not.include('quit:');
      expect(short).to.not.include('open:');
      expect(short).to.not.include('quit:');
      expect(pressured).to.include('retained-under-pressure');
      expect(pressured).to.not.include('open:');
      expect(pressured).to.not.include('quit:');
      expect(render(120, 40)).to.eql(wide);
    });
  });

  describe('startup frame', () => {
    it('shares the balanced log lane with ready output', () => {
      const output = DevOutputLog.create({ maxLines: 2 });
      output.push(
        processEvent(
          'stdout',
          '2:08:13 pm [vite] page reload /sample/project/retained-tail.ts\n',
        ),
      );
      output.push(processEvent('stdout', 'short\n'));
      const width = 40;
      const args = {
        identity: pkg(),
        paths: paths(),
        url: 'http://localhost:1234/',
        lines: output.lines(),
        logLines: 2,
        ...frame(width, 40),
      };
      const startupRows = stripAnsi(DevScreen.startupToString({ ...args, spinner: '⠋' })).split(
        '\n',
      );
      const readyRows = stripAnsi(DevScreen.toString(args)).split('\n');
      const findLog = (rows: string[], sequence: number) => {
        return rows.find((line) => line.startsWith(` ${sequence}  out  `)) ?? '';
      };
      const startupLog = findLog(startupRows, 1);
      const readyLog = findLog(readyRows, 1);

      for (const line of [startupLog, readyLog]) {
        expect(line.startsWith(' 1  out  ')).to.eql(true);
        expect(Cli.Fmt.Text.Width.measure(line)).to.eql(width - 1);
        expect(line).to.include('…');
        expect(line).to.include('tail.ts');
      }
      expect(findLog(startupRows, 2)).to.eql(' 2  out  short');
      expect(findLog(readyRows, 2)).to.eql(' 2  out  short');
      expect(readyRows[1]).to.eql('━'.repeat(width));
      expect(readyRows).to.include('┄'.repeat(width));
    });

    it('budgets header, spinner, cursor, metadata, and elastic logs as one physical frame', () => {
      const output = DevOutputLog.create({ maxLines: 5 });
      output.push(processEvent('stdout', 'one\n'));
      output.push(processEvent('stdout', 'two\n'));
      output.push(processEvent('stdout', 'three\n'));
      const render = (height: number) =>
        stripAnsi(DevScreen.startupToString({
          identity: pkg(),
          paths: paths(),
          url: 'http://localhost:1234/',
          lines: output.lines(),
          logLines: 5,
          spinner: '⠋',
          ...frame(40, height),
        }));

      const short = render(10);
      const medium = render(12);
      const tall = render(13);

      expect(physicalRows(short)).to.eql(10);
      expect(short).to.not.include(' out  one');
      expect(short).to.not.include(' out  three');
      expect(physicalRows(medium)).to.eql(12);
      expect(medium).to.not.include(' out  one');
      expect(medium).to.include(' out  two');
      expect(medium).to.include(' out  three');
      expect(physicalRows(tall)).to.eql(13);
      expect(tall).to.include(' out  one');
      expect(tall).to.include(' out  two');
      expect(tall).to.include(' out  three');
      expect(output.lines().length).to.eql(3);
    });

    it('renders header, spinner, metadata, and truthful parent-owned status rows', () => {
      const output = DevOutputLog.create({ maxLines: 5 });
      output.pushDisplay('stdout', STARTING_DEV_SERVER);
      output.push(processEvent('stdout', 'transforming modules…\n'));
      output.push(processEvent('stderr', 'warning: dependency pre-bundle pending…\n'));

      const width = 50;
      const raw = DevScreen.startupToString({
        identity: pkg(),
        dist: dist(),
        paths: paths(),
        url: 'http://localhost:1234/',
        lines: output.lines(),
        logLines: 3,
        spinner: '⠋',
        ...frame(width, 40),
      });
      const text = stripAnsi(raw);
      const rows = text.split('\n');

      expectRowsBounded(raw, width);
      expect(rows[0].startsWith('@sys/example')).to.eql(true);
      expect(rows[0].endsWith('0.0.0')).to.eql(true);
      expect(rows[1]).to.eql('━'.repeat(width));
      expect(rows[2]).to.eql('⠋');
      expect(rows[3]).to.include('http://localhost:1234/');
      expect(text).to.include('· 3d');
      expect(text).to.include(`\n 1  out  ${STARTING_DEV_SERVER}`);
      expect(text).to.include('\n 2  out  transforming modules…');
      expect(text).to.include('\n 3  err  warning: dependency pre-bundle pending…');
    });

    it('aligns the seeded startup row as output sequences widen', () => {
      const output = DevOutputLog.create({ maxLines: 120 });
      output.pushDisplay('stdout', STARTING_DEV_SERVER);
      for (let current = 1; current <= 100; current++) {
        output.push(processEvent('stdout', `line-${current}\n`));
      }

      const text = stripAnsi(DevScreen.startupToString({
        identity: pkg(),
        paths: paths(),
        url: 'http://localhost:1234/',
        lines: output.lines(),
        logLines: 120,
        spinner: '⠋',
        ...frame(80, 140),
      }));

      expect(text).to.include(`\n   1  out  ${STARTING_DEV_SERVER}`);
      expect(text).to.include('\n 100  out  line-99');
      expect(text).to.include('\n 101  out  line-100');
    });
  });
});

/**
 * Helpers:
 */
function frame(width: number, height = 40) {
  return { viewport: { width, height }, cursorRows: 1, renderedAt: RENDERED_AT };
}

function physicalRows(text: string) {
  return text ? text.split('\n').length + 1 : 0;
}

function expectBudget(
  input: Parameters<typeof readyRowBudget>[0],
  expected: ReturnType<typeof readyRowBudget>,
) {
  expect(readyRowBudget(input)).to.eql(expected);
}

function expectRowsBounded(text: string, width: number) {
  text.split('\n').forEach((line) => {
    expect(Cli.Fmt.Text.Width.measure(line) <= width).to.eql(true);
  });
}

function hyperlinkLabel(input: string, url: URL) {
  const open = `\x1b]8;;${url.href}\x1b\\`;
  const close = '\x1b]8;;\x1b\\';
  const start = input.indexOf(open);
  if (start < 0) return undefined;
  const labelStart = start + open.length;
  const end = input.indexOf(close, labelStart);
  return end < 0 ? undefined : input.slice(labelStart, end);
}

function dist(): t.DistPkg {
  return {
    build: { time: RENDERED_AT - 3 * Time.Date.DAY },
    hash: { digest: HASH, parts: {} },
  } as t.DistPkg;
}
