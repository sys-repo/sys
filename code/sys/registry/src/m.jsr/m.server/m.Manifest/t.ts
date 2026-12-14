import type { t } from './common.ts';

/**
 * Tools for working with a module's source-code.
 */
export declare namespace JsrManifest {
  /** JSR source manifest API. */
  export type Lib = {
    /**
     * Create a new manifest instance from the given fetched definition.
     */
    create(pkg: t.Pkg, def: t.JsrFetch.Pkg.Manifest): Instance;

    /**
     * Create the manifest by fetching the definition from origin.
     */
    fetch(
      name: t.StringPkgName,
      version?: t.StringSemver,
      options?: t.JsrFetch.Pkg.Options,
    ): Promise<Fetch.Response>;
  };

  /**
   * A utility object representing a module manifest.
   */
  export type Instance = {
    /** Package identity for the manifest. */
    readonly pkg: t.Pkg;
    /** Raw manifest definition as returned by the JSR API. */
    readonly def: t.JsrFetch.Pkg.Manifest;
    /** Frozen, sorted snapshot of the manifest paths. */
    readonly paths: readonly t.StringPath[];
    /** Pull manifest files, optionally filtering them and writing them locally. */
    pull(options?: Pull.Options | t.StringDir): Promise<Pull.Response>;
  };

  /**
   * Manifest fetch contracts.
   */
  export namespace Fetch {
    /** Response from the `Manifest.fetch` method. */
    export type Response = Success | Fail;

    type Common = {
      readonly ok: boolean;
      readonly status: t.HttpStatusCode;
      readonly origin: t.StringUrl;
    };

    /** Successfully fetched Manifest from origin. */
    export type Success = Common & {
      /** Wrapped manifest helper created from the fetched payload. */
      readonly manifest: Instance;
      /** Success case never includes an error. */
      readonly error?: undefined;
    };

    /** Failed while fetching Manifest from origin. */
    export type Fail = Common & {
      /** Aggregated failure explaining why the manifest could not be produced. */
      readonly error: t.StdError;
      /** Failures never include a manifest instance. */
      readonly manifest?: never;
    };
  }

  /**
   * Manifest pull contracts.
   */
  export namespace Pull {
    /** Response from `manifest.pull` method. */
    export type Response = {
      /** True when every selected file was verified and any requested writes succeeded. */
      ok: boolean;
      /** Per-file acquisition results, sorted by selected manifest path. Empty if pull admission fails. */
      files: File[];
      /** Aggregated admission, fetch, or write error, when any step failed. */
      error?: t.StdError;
      /** Output directory details when a write destination was supplied and admitted. */
      written?: {
        /** Absolute path of the intended package directory, even when no files were written. */
        absolute: t.StringDir;
        /** Package-specific output directory relative to the configured write root. */
        relative: t.StringDir;
        /** Totals for the completed write step. */
        total: {
          /** Number of files written to disk. */
          files: t.NumberTotal;
        };
      };
    };

    /** The selected manifest path and either verified bytes or an acquisition failure. */
    export type File =
      & { readonly path: t.StringPath }
      & (t.HttpFetch.Response<Blob> | RejectedFile);

    /** Local admission or size failure, not an HTTP response. */
    type RejectedFile = {
      readonly ok: false;
      readonly error: t.StdError;
      readonly data?: undefined;
      readonly status?: undefined;
      readonly statusText?: undefined;
      readonly checksum?: undefined;
    };

    /** Options passed to `manifest.pull` method. */
    export type Options = {
      /** Cancels acquisition, including when the lifecycle ends during path selection. */
      until?: t.UntilInput;
      /** Nonempty, trusted and stable local directory. Omit to pull into memory only. */
      write?: t.StringDir;
      /** Predicate used to keep or skip manifest paths before pulling them. */
      filter?: t.Fs.Path.Filter;
    };
  }
}
