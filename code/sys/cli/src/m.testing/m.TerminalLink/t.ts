/**
 * Inspect terminal hyperlinks in captured CLI output.
 */
export declare namespace TerminalLink {
  /** Test surface for the CLI's parameterless, ST-terminated OSC 8 links. */
  export type Lib = {
    /** Prefix common to opening and closing frames. */
    readonly prefix: string;
    /** Read the first exact target's styled label, or undefined if absent or unclosed. */
    readonly label: (input: string, url: URL) => string | undefined;
  };
}
