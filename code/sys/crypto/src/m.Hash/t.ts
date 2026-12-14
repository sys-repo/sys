import type { t } from '../common.ts';

/**
 * Hash helper contracts.
 */
export declare namespace Hash {
  /** Tools for generating and manipulating hashes. */
  export type Lib = {
    /** Boolean flag helpers for evaluating hash values. */
    readonly Is: Is.Lib;

    /** Hash UTF-8 text or a selected byte range with SHA-1. */
    sha1(input: Input, options?: Options): string;

    /** Hash UTF-8 text or a selected byte range with SHA-256. */
    sha256(input: Input, options?: Options): string;

    /** Convert a bytes array to a hex string. */
    toHex(bytes: Uint8Array): string;

    /** Shorten a hash for display, format: `left .. right`. */
    shorten(
      hash: string,
      length: number | [number, number],
      options?: Shorten.OptionsInput,
    ): string;

    /** Resolve the various hash inputs into a single top-level hash value. */
    toString(input?: t.HashInput): string;

    /** Extract the prefix of the hash value, eg: `sha256-0x000` → `sha256`. */
    prefix(input?: t.StringHash): string;
  };

  /** Unnormalized UTF-8 text or a `Uint8Array` range backed by a fixed, attached `ArrayBuffer`. */
  export type Input = string | Uint8Array;

  /** Synchronously hash the supplied bytes without changing them. */
  export type ToHash = (bytes: Uint8Array<ArrayBuffer>) => string;

  /** Options passed to hash methods. */
  export type Options = {
    /** Include the algorithm prefix (default: true), independently of encoding. */
    prefix?: boolean;
    /** Digest encoding (default: 'hex'); 'base64' uses standard Base64 with padding. */
    encoding?: 'hex' | 'base64';
  };

  /**
   * Hash shortening contracts.
   */
  export namespace Shorten {
    /** Options passed to the `Hash.shorten` method. */
    export type Options = {
      trimPrefix?: boolean | string | string[];
      divider?: string;
    };

    /** Flexible options accepted by `Hash.shorten`. */
    export type OptionsInput = Options | boolean;
  }

  /**
   * Hash predicate contracts.
   */
  export namespace Is {
    /** Boolean flag helpers for evaluating hash values. */
    export type Lib = {
      /** Determine if the given object represents a composite hash. */
      composite(input: unknown): input is t.CompositeHash;

      /** Determine if the given object is a composite-hash builder. */
      compositeBuilder(input: unknown): input is t.CompositeHash.Builder;

      /** Determine if the hash input is empty. */
      empty(input: t.HashInput): boolean;
    };
  }
}
