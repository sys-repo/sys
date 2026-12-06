import { metadataRow } from '../../m.fmt/u.ts';
import { c, Cli, Is, Num, Path, type t } from '../common.ts';
import { ViteScreenLayout } from '../u/u.vite.screen.layout.ts';

type FrameArgs = t.ViteDev.Screen.Frame.Args;
type Viewport = t.ViteDev.Screen.Frame.Viewport;

const DEFAULT_LOG_LINES = 10;
const MAX_LOG_LINES = 200;

/** Ready-frame rows to keep ahead of the shortcut hints. */
export const READY_LAYOUT = { preferredTailRows: 5 } as const;

/** Dev-screen frame layout isolated from runtime lifecycle effects. */
export const DevScreenLayout = {
  logLines: (input?: unknown) => wrangle.logLines(input),

  startup(args: t.ViteDev.Screen.Frame.StartupArgs): t.ViteDev.Screen.Frame.StartupOutput {
    const viewport = wrangle.viewport(args.viewport);
    const capacity = wrangle.capacity(viewport, args.cursorRows);
    const headerRows = ViteScreenLayout.applicationHeader(
      args.identity,
      viewport.width,
      args.version,
    );
    const visibleHeader = headerRows.slice(0, capacity);
    const showSpinner = viewport.width > 0 && capacity > visibleHeader.length;
    const bodyCapacity = Math.max(0, capacity - visibleHeader.length - (showSpinner ? 1 : 0));
    const coreRowCount = wrangle.startupCore(args, viewport.width, 1).length;
    const visibleCount = Math.min(
      wrangle.logLines(args.logLines),
      Math.max(0, bodyCapacity - coreRowCount),
    );
    const visible = visibleCount === 0 ? [] : args.lines.slice(-visibleCount);
    const sequenceWidth = ViteScreenLayout.outputSequenceWidth(visible);
    const bodyRows = [
      ...wrangle.startupCore(args, viewport.width, sequenceWidth),
      ...visible.map((line) => ViteScreenLayout.outputRow(line, viewport.width, sequenceWidth)),
    ];

    return {
      header: ViteScreenLayout.renderRows(visibleHeader, viewport.width),
      body: ViteScreenLayout.renderRows(bodyRows.slice(0, bodyCapacity), viewport.width),
      showSpinner,
    };
  },

  startupToString(args: t.ViteDev.Screen.Frame.StartupArgs) {
    const output = DevScreenLayout.startup(args);
    const rows = [
      output.header,
      output.showSpinner ? args.spinner ?? '⠋' : '',
      output.body,
    ].filter(Boolean);
    return rows.join('\n').trimEnd();
  },

  toString(args: t.ViteDev.Screen.Frame.Args) {
    const viewport = wrangle.viewport(args.viewport);
    const { width } = viewport;
    const capacity = wrangle.capacity(viewport, args.cursorRows);
    const subHr = ViteScreenLayout.dashedDivider(width);
    const headerRows = ViteScreenLayout.applicationHeader(args.identity, width, args.version);
    const separator = ['', subHr];
    const fixedRowCount = headerRows.length + wrangle.readyMetadata(args, width, 1).length +
      separator.length;
    const footer = wrangle.keyboardFooter(width);
    const { logRows, showFooter } = readyRowBudget({
      room: Math.max(0, capacity - fixedRowCount),
      wanted: Math.min(args.lines.length, wrangle.logLines(args.logLines)),
      footerRows: footer.length,
      preferredTailRows: READY_LAYOUT.preferredTailRows,
    });
    const visible = logRows === 0 ? [] : args.lines.slice(-logRows);
    const sequenceWidth = ViteScreenLayout.outputSequenceWidth(visible);
    const metadata = wrangle.readyMetadata(args, width, sequenceWidth);
    const flow = [
      ...headerRows,
      ...metadata,
      ...separator,
      ...visible.map((line) => ViteScreenLayout.outputRow(line, width, sequenceWidth)),
    ];
    const rows = Cli.Screen.Dock.bottom({ capacity, flow, footer: showFooter ? footer : [] });

    return ViteScreenLayout.renderRows(rows, width);
  },
} as const;

/** Budget the newest log rows and the optional footer together. */
export function readyRowBudget(args: {
  room: number;
  wanted: number;
  footerRows: number;
  preferredTailRows: number;
}): { readonly logRows: number; readonly showFooter: boolean } {
  const { room, wanted, footerRows, preferredTailRows } = args;
  if (footerRows === 0) return { logRows: Math.min(room, wanted), showFooter: false };

  const tail = Math.min(wanted, preferredTailRows);
  if (room >= tail + footerRows) {
    return { logRows: Math.min(wanted, room - footerRows), showFooter: true };
  }

  // Do not spend space freed by the footer on older rows as the screen shrinks.
  return { logRows: Math.min(tail, room), showFooter: false };
}

/**
 * Helpers:
 */
const wrangle = {
  logLines(input?: unknown) {
    const value = Is.num(input) ? input : Is.string(input) ? Number(input) : undefined;
    return Is.num(value)
      ? Math.min(MAX_LOG_LINES, Math.max(0, Math.floor(value)))
      : DEFAULT_LOG_LINES;
  },

  viewport(input: Viewport): Viewport {
    return {
      width: wrangle.dimension(input.width),
      height: wrangle.dimension(input.height),
    };
  },

  dimension(input: number) {
    return Num.Is.finite(input) ? Math.max(0, Math.floor(input)) : 0;
  },

  capacity(viewport: Viewport, cursorRows: number) {
    return Math.max(0, viewport.height - wrangle.dimension(cursorRows));
  },

  startupCore(args: FrameArgs, width: number, sequenceWidth: number) {
    const metadataColumn = ViteScreenLayout.metadataColumn(width, sequenceWidth);
    const indent = ViteScreenLayout.indent(metadataColumn);
    const input = Path.trimCwd(args.paths.app.entry);
    const output = wrangle.outputDir(args);
    const subHr = ViteScreenLayout.dashedDivider(width);
    return [
      ViteScreenLayout.serviceUrl(args.url, metadataColumn, width),
      `${indent}${c.green('↑')}`,
      metadataRow({
        label: 'input',
        value: input,
        width,
        indent: metadataColumn,
        labelWidth: 9,
        styledLabel: c.green('input'),
      }),
      metadataRow({
        label: 'output',
        value: output.label,
        valueUrl: output.directoryUrl,
        width,
        indent: metadataColumn,
        labelWidth: 9,
        styledLabel: c.white('output'),
        suffix: ViteScreenLayout.distSuffix(args.dist, output.manifestUrl, args.renderedAt),
        valueColor: c.gray,
      }),
      '',
      subHr,
    ];
  },

  readyMetadata(args: FrameArgs, width: number, sequenceWidth: number) {
    const metadataColumn = ViteScreenLayout.metadataColumn(width, sequenceWidth);
    const indent = ViteScreenLayout.indent(metadataColumn);
    const input = Path.trimCwd(args.paths.app.entry);
    const output = wrangle.outputDir(args);
    return [
      '',
      ViteScreenLayout.serviceUrl(args.url, metadataColumn, width, { mark: true }),
      `${indent}${c.green('↑')}`,
      metadataRow({
        label: 'input',
        value: input,
        width,
        indent: metadataColumn,
        labelWidth: 9,
        styledLabel: c.green('input'),
      }),
      metadataRow({
        label: 'output',
        value: output.label,
        valueUrl: output.directoryUrl,
        width,
        indent: metadataColumn,
        labelWidth: 9,
        styledLabel: c.white('output'),
        suffix: ViteScreenLayout.distSuffix(args.dist, output.manifestUrl, args.renderedAt),
        valueColor: c.gray,
      }),
    ];
  },

  outputDir(args: FrameArgs) {
    const label = Path.trimCwd(args.paths.app.outDir);
    const manifestUrl = args.dist
      ? Path.toFileUrl(Path.resolve(args.paths.cwd, args.paths.app.outDir, 'dist.json'))
      : undefined;
    const directoryUrl = manifestUrl ? new URL('./', manifestUrl) : undefined;
    return { label, directoryUrl, manifestUrl } as const;
  },

  keyboardFooter(width: number) {
    const quit = Cli.Fmt.Keyboard.command({ label: 'quit', keys: ['q'] });
    const row = Cli.Fmt.Keyboard.row({
      width,
      candidates: [
        {
          left: Cli.Fmt.Keyboard.command({
            label: 'open',
            keys: ['o'],
            keyColor: 'cyan',
            context: 'browser',
          }),
          right: quit,
        },
        {
          left: Cli.Fmt.Keyboard.command({ label: 'open', keys: ['o'], keyColor: 'cyan' }),
          right: quit,
        },
      ],
    });
    if (!row) return [];

    return [c.dim(c.gray(Cli.Fmt.hr({ width, weight: 'dashed' }))), row];
  },
} as const;
