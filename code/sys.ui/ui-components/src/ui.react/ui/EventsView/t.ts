import type { t } from './common.ts';

/**
 * Display the latest supplied event and browse earlier occurrences.
 */
export declare namespace EventsView {
  /** The host retains events and decides whether to announce incoming events. */
  export type Lib = {
    /** Show the latest supplied event and its history together. */
    readonly UI: <E extends t.EventWithKind>(props: Props<E>) => t.ReactNode;
    /** Show the count and its disclosure inside an existing row, without adding a label or frame. */
    readonly Value: <E extends t.EventWithKind>(props: ValueProps<E>) => t.ReactNode;
  };

  /** Event display options with controls for the surrounding readout. */
  export type Props<E extends t.EventWithKind = t.EventWithKind> = ValueProps<E> & {
    /** Defaults to `latest event` and `events`. Custom labels are rendered as supplied. */
    readonly labels?: { readonly latest?: t.ReactNode; readonly events?: t.ReactNode };
    /**
     * Identify the occurrence, not its kind. A stable key preserves the current row and its
     * Copy attempt across array replacements while the occurrence stays visible and unique.
     * Blank or duplicate keys in the visible window exclude those rows from browsing and
     * individual Copy. Without keys, replacing the array resets history selection and feedback.
     */
    readonly getOccurrenceKey?: (event: E) => string;
    /**
     * Enable Copy for all supplied events and each navigable history row. Off by default.
     * `true` copies literal event kinds (newline-separated for all), not labels or rendered
     * values. A handler replaces both formatting and writing.
     * Keep the same `items` reference to preserve a pending Copy all attempt and its feedback.
     * A new array starts a new snapshot without cancelling writes already in progress.
     */
    readonly copy?: boolean | OnCopy<E>;
    /** Use monospace for event values only; labels and counts remain sans-serif. Defaults to false. */
    readonly mono?: boolean;
    readonly debug?: boolean;
  };

  /**
   * `all` snapshots every supplied occurrence in input order at activation, regardless of `tail`
   * or disclosure. `event` carries the object from one navigable history row. Only the array
   * is copied; both requests retain the host's event objects.
   */
  export type CopyRequest<E extends t.EventWithKind = t.EventWithKind> =
    | { readonly scope: 'all'; readonly items: readonly E[] }
    | { readonly scope: 'event'; readonly event: E };

  /**
   * Return the write promise. Resolve to confirm success or reject to report failure.
   * Repeated activations of the same pending action share that attempt.
   */
  export type OnCopy<E extends t.EventWithKind = t.EventWithKind> = (
    request: CopyRequest<E>,
  ) => Promise<void>;

  /** Event display options shared by the standalone readout and the unframed value. */
  export type ValueProps<E extends t.EventWithKind = t.EventWithKind> = {
    /** Supply occurrences oldest first; repeats are distinct. History is displayed newest first. */
    readonly items: readonly E[];
    /** Control count disclosure through `onToggle`. Omit for local state, initially closed. */
    readonly disclosure?: Disclosure;
    /**
     * Limit displayed history to the newest N without changing the count or the latest summary.
     * Omitted or non-finite shows all supplied events; finite values round down to a minimum of 0.
     * With a limit of 0, a nonzero count is plain text with no disclosure control.
     */
    readonly tail?: number;
    /** Render an occurrence synchronously in the summary and history. Defaults to its literal `kind`. */
    readonly renderItem?: (event: E) => t.ReactNode;
    readonly theme?: t.CommonTheme;
    readonly style?: t.Style.Input;
  };

  /** The viewer requests a change on activation; rendering never changes the host's value. */
  export type Disclosure = {
    readonly expanded: boolean;
    readonly onToggle: (next: boolean) => void;
  };
}
