/**
 * Standalone generated-extension ABI types.
 *
 * These structural shapes intentionally duplicate host launcher contracts so the materialized
 * extension can run outside this repository without repo-local type imports. Keep this file
 * dependency-free and guard drift with host-policy compatibility tests.
 */
export type ExtensionApi = {
  readonly registerTool: <Params, Details, Block extends TextBlock | ImageBlock = TextBlock>(
    tool: RegisteredTool<Params, Details, Block>,
  ) => void;
};

export type RegisteredTool<Params, Details, Block> = {
  readonly name: string;
  readonly label: string;
  readonly description: string;
  readonly promptSnippet: string;
  readonly promptGuidelines: readonly string[];
  readonly parameters: JsonSchema;
  readonly execute: (
    toolCallId: string,
    params: Params,
    signal: AbortSignal | undefined,
    onUpdate: unknown,
    ctx: ToolContext,
  ) => Promise<ToolResult<Details, Block>>;
};

export type ToolContext = {
  readonly cwd: string;
  readonly model?: { readonly input: readonly string[] };
};

export type JsonSchema = {
  readonly type: string;
  readonly additionalProperties?: boolean;
  readonly required?: readonly string[];
  readonly properties?: Record<string, JsonSchema>;
  readonly minimum?: number;
  readonly items?: JsonSchema;
  readonly description?: string;
};

export type OcrPolicy = {
  readonly readRoots: readonly string[];
  readonly protectedRoots: readonly string[];
  readonly tmpRoot: string;
  readonly publication?: { readonly writeRoots: readonly string[]; readonly copy: boolean; readonly protectedRoots: readonly string[] };
  readonly pdf: OcrPdfPolicy;
  readonly executables: OcrExecutables;
  readonly installCommand: OcrInstallCommand;
};

export type OcrPdfPolicy = {
  readonly enabled: boolean;
  readonly languages: readonly string[];
  readonly defaultLanguage: string;
  readonly dpi: number;
  readonly maxPages: number;
  readonly maxChars: number;
  readonly timeoutMs: number;
};

export type OcrExecutables = {
  readonly pdfinfo: string;
  readonly pdftoppm: string;
  readonly tesseract?: string;
};

export type OcrInstallCommand = {
  readonly cmd: string;
  readonly args: readonly string[];
  readonly text: string;
};

export type OcrPdfParams = {
  readonly path: string;
  readonly pageStart?: number;
  readonly pageEnd?: number;
  readonly language?: string;
  readonly receipt?: boolean;
};

export type OcrPdfSuccessDetails = {
  readonly ok: true;
  readonly path: string;
  readonly resolved: string;
  readonly pageStart: number;
  readonly pageEnd: number;
  readonly pagesProcessed: number;
  readonly language: string;
  readonly dpi: number;
  readonly chars: number;
  readonly truncated: boolean;
  readonly cleanup?: { readonly ok: false; readonly reason: string };
};

export type OcrPdfFailureDetails = {
  readonly ok: false;
  readonly path: string;
  readonly resolved?: string;
  readonly reason: string;
  readonly installCommand?: string;
};

export type OcrPdfDetails = OcrPdfSuccessDetails | OcrPdfFailureDetails;

export type TextBlock = {
  readonly type: 'text';
  readonly text: string;
};

export type ImageBlock = {
  readonly type: 'image';
  readonly mimeType: 'image/png';
  readonly data: string;
};

export type InspectPdfPageParams = {
  readonly receipt?: boolean;
  readonly path: string;
  readonly page: number;
};

export type InspectPdfPageDetails = OcrPdfFailureDetails | {
  readonly ok: true;
  readonly page: number;
  readonly width: number;
  readonly height: number;
};

export type ToolResult<Details = OcrPdfDetails, Block = TextBlock> = {
  readonly content: readonly Block[];
  readonly details: Details;
  readonly isError?: true;
};

export type CommandInput = {
  readonly cmd: string;
  readonly args: readonly string[];
  readonly timeoutMs: number;
  readonly maxStdoutBytes: number;
  readonly maxStderrBytes: number;
  /** Capture raw stdout and stop the producer if it exceeds the cap. */
  readonly binaryStdout?: true;
  readonly stdin?: Uint8Array;
  readonly signal?: AbortSignal;
};

export type CommandOutput = {
  readonly code: number;
  readonly stdout: string;
  readonly stderr: string;
  readonly stdoutBytes?: Uint8Array;
  /** Binary stdout read failed; no bytes are delivered. */
  readonly stdoutFailed?: boolean;
  /** Independent process/pipe failures, with owner phase names. */
  readonly captureFailure?: string;
  readonly timedOut?: boolean;
  readonly cancelled?: boolean;
  readonly failedToStart?: boolean;
  /** Stdout exceeded the cap, or a text stdout read failed. */
  readonly stdoutTruncated?: boolean;
  readonly stderrTruncated?: boolean;
};

export type CommandRunner = (input: CommandInput) => Promise<CommandOutput>;
export type CleanupRunner = (path: string) => Promise<OcrPdfSuccessDetails['cleanup']>;

export type GuardResult =
  | {
    readonly ok: true;
    readonly requested: string;
    readonly resolved: string;
    readonly root: string;
  }
  | {
    readonly ok: false;
    readonly requested: string;
    readonly resolved?: string;
    readonly reason: string;
  };

export type PageRange = {
  readonly pageStart: number;
  readonly pageEnd: number;
  readonly pagesRequested: number;
};

export type OcrRunInput = {
  readonly params: OcrPdfParams;
  readonly cwd: string;
  readonly policy: OcrPolicy;
  readonly command?: CommandRunner;
  readonly cleanup?: CleanupRunner;
  readonly signal?: AbortSignal;
};

export type OcrRunTestInput = Omit<OcrRunInput, 'policy'> & { readonly policy?: OcrPolicy };
