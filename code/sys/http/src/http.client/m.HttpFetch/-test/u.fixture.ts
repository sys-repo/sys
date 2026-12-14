import { expect, type t } from '../../../-test.ts';

export type HeaderEntries = readonly (readonly [string, string])[];

type FailureExpectation = {
  readonly url: string;
  readonly status: t.HttpStatusCode;
  readonly statusText: string;
  readonly cause: t.StdError;
  readonly headers?: HeaderEntries;
  readonly policyFailure?: t.HttpFetch.ResponsePolicy.FailureKind;
};

/** Compare live header entries and their error record without round-tripping either view. */
export function assertFailure(
  res: t.HttpFetch.Response<unknown>,
  expected: FailureExpectation,
) {
  const { url, status, statusText, cause, headers = [], policyFailure } = expected;
  const { headers: liveHeaders, ...failure } = res;
  expect([...liveHeaders]).to.eql(headers);
  expect(failure).to.eql({
    ok: false,
    status,
    statusText,
    url,
    data: undefined,
    error: {
      name: 'HttpError',
      message: `HTTP/GET request failed: ${url}`,
      cause,
      status,
      statusText,
      headers: Object.fromEntries(headers),
      ...(policyFailure ? { policyFailure } : {}),
    },
    checksum: undefined,
  });
}

/** Assert the canonical cancellation without allowing additional diagnostic fields. */
export function assertCancelled(
  res: t.HttpFetch.Response<unknown>,
  url: string,
  headers?: HeaderEntries,
) {
  expect(res.error?.cause?.cause).to.eql(undefined);
  const statusText = 'Fetch operation cancelled before completing';
  assertFailure(res, {
    url,
    status: 499,
    statusText,
    cause: { name: 'HttpError', message: statusText },
    headers,
  });
}

/** Create one explicit bounded response policy for tests. */
export function responsePolicy(
  sourceOrigins: readonly t.StringUrl[],
  overrides: Partial<t.HttpFetch.ResponsePolicy> = {},
): t.HttpFetch.ResponsePolicy {
  return {
    maxBytes: 1024,
    timeout: 1000,
    maxRedirects: 2,
    progressInterval: 25,
    sourceOrigins,
    credentialOrigins: [],
    ...overrides,
  };
}

/** Create one bounded Fetch capability configuration for tests. */
export function fetchOptions(
  sourceOrigins: readonly t.StringUrl[],
  policyOverrides: Partial<t.HttpFetch.ResponsePolicy> = {},
  options: Omit<t.HttpFetch.CreateOptions, 'policy'> = {},
): t.HttpFetch.CreateOptions {
  return {
    ...options,
    policy: responsePolicy(sourceOrigins, policyOverrides),
  };
}

/** Count abort listener registrations and removals on a test-owned signal. */
export function trackAbortListeners(signal: AbortSignal) {
  const addEventListener = signal.addEventListener.bind(signal);
  const removeEventListener = signal.removeEventListener.bind(signal);
  let added = 0;
  let removed = 0;

  Object.defineProperty(signal, 'addEventListener', {
    value(
      type: string,
      listener: EventListenerOrEventListenerObject,
      options?: boolean | AddEventListenerOptions,
    ) {
      if (type === 'abort') added++;
      addEventListener(type, listener, options);
    },
  });
  Object.defineProperty(signal, 'removeEventListener', {
    value(
      type: string,
      listener: EventListenerOrEventListenerObject,
      options?: boolean | EventListenerOptions,
    ) {
      if (type === 'abort') removed++;
      removeEventListener(type, listener, options);
    },
  });

  return { count: () => ({ added, removed }) };
}
