import { Err, Is, type t } from '../common.ts';
import type { InvokeFetch, InvokeFetchArgs, InvokeFetchDependencies } from './t.ts';
import { discardHeadBody, readBody } from './u.body.ts';
import { failureResponse, isPolicyFailure, policyFailureResponse } from './u.failure.ts';
import { requestHeaders } from './u.headers.ts';
import { inputHref, parseUrl, resolveRedirect, safeHref, validateInit } from './u.input.ts';
import { CANCELLED, createOperation } from './u.operation.ts';

const REDIRECT_STATUS = new Set([301, 302, 303, 307, 308]);
const SHA256 = /^sha256-[0-9a-f]{64}$/;

const DEFAULT_DEPS: InvokeFetchDependencies = {
  loadChecksum: () => import('./u.checksum.ts'),
};

/** Execute one bounded Fetch request. */
export const invokeFetch: InvokeFetch = createInvokeFetch(DEFAULT_DEPS);

/** Create a package-internal bounded Fetch dependency seam. */
export function createInvokeFetch(deps: InvokeFetchDependencies): InvokeFetch {
  return async (args) => await invokeFetchWith(deps, args);
}

async function invokeFetchWith<T>(
  deps: InvokeFetchDependencies,
  args: InvokeFetchArgs<T>,
): Promise<t.HttpFetch.Response<T>> {
  const method = args.method;
  const href = inputHref(args.input);
  const safeUrl = safeHref(href);

  if (args.externalSignal.aborted) {
    return failureResponse({
      method,
      safeUrl,
      status: 499,
      statusText: 'Fetch operation cancelled before completing',
      headers: new Headers(),
      cause: Err.std('Fetch operation cancelled before completing', { name: 'HttpError' }),
    });
  }

  const policy = args.policy;
  if (!policy) return policyFailureResponse(method, safeUrl, 'invalid-policy');
  if (!validateInit(args.init) || !Is.record(args.options)) {
    return policyFailureResponse(method, safeUrl, 'invalid-request');
  }

  let onProgress: t.HttpFetch.ResponsePolicy.ProgressHandler | undefined;
  let expectedChecksum: t.StringHash | undefined;
  try {
    onProgress = args.options.onProgress;
    expectedChecksum = method === 'GET' ? args.options.checksum : undefined;
  } catch {
    return policyFailureResponse(method, safeUrl, 'invalid-request');
  }
  if (onProgress !== undefined && !Is.func(onProgress)) {
    return policyFailureResponse(method, safeUrl, 'invalid-request');
  }
  if (
    expectedChecksum !== undefined && (!Is.str(expectedChecksum) || !SHA256.test(expectedChecksum))
  ) {
    return policyFailureResponse(method, safeUrl, 'invalid-request');
  }

  if (!href) return policyFailureResponse(method, safeUrl, 'invalid-url');
  const requested = parseUrl(href);
  if (!requested) return policyFailureResponse(method, safeUrl, 'invalid-url');
  if (!policy.sourceOrigins.has(requested.origin)) {
    return policyFailureResponse(method, safeUrl, 'source-denied');
  }

  const requestedUrl = requested.href;
  const operation = createOperation(args.externalSignal, policy.timeout);
  let stage = 'fetching';
  let responseHeaders = new Headers();

  try {
    operation.throwIfStopped();
    const authoritativeHeaders = requestHeaders({
      contentType: args.contentType,
      contentTypePolicy: args.contentTypePolicy,
      init: args.init,
      defaults: args.defaultHeaders,
    });
    let current = requested;
    let redirects = 0;
    const visited = new Set<string>([current.href]);

    while (true) {
      operation.throwIfStopped();
      const headers = policy.credentialOrigins.has(current.origin)
        ? new Headers(authoritativeHeaders)
        : new Headers();

      stage = 'fetching';
      responseHeaders = new Headers();
      const request = fetch(current.href, {
        ...args.init,
        method,
        body: undefined,
        headers,
        signal: operation.signal,
        redirect: 'manual',
        credentials: 'omit',
        referrer: '',
        referrerPolicy: 'no-referrer',
      });
      const response = await operation.raceFetch(request);
      operation.throwIfStopped();
      stage = 'handling response';
      responseHeaders = response.headers;

      if (REDIRECT_STATUS.has(response.status)) {
        const location = response.headers.get('location');
        await operation.cancelResponse(response);
        operation.throwIfStopped();

        const next = resolveRedirect(current, location) ?? operation.fail('redirect-invalid');
        if (!policy.sourceOrigins.has(next.origin)) operation.fail('source-denied');
        if (current.protocol === 'https:' && next.protocol === 'http:') {
          operation.fail('redirect-downgrade');
        }
        if (visited.has(next.href)) operation.fail('redirect-loop');
        if (redirects >= policy.maxRedirects) operation.fail('redirect-limit');

        redirects++;
        visited.add(next.href);
        current = next;
        continue;
      }

      if (!response.ok) {
        await operation.cancelResponse(response);
        operation.throwIfStopped();
        const statusText = response.statusText;
        const message = `${response.status} ${statusText || 'HTTP Error'}`;
        return failureResponse({
          method,
          safeUrl,
          status: response.status,
          statusText,
          headers: response.headers,
          cause: Err.std(message, { name: 'HttpError' }),
        });
      }

      const bytes = method === 'HEAD'
        ? await discardHeadBody(response, operation)
        : await readBody({
          operation,
          response,
          policy,
          requestedUrl,
          finalUrl: current.href,
          onProgress,
        });
      operation.throwIfStopped();

      let checksum: t.HttpFetch.ResponseChecksum | undefined;
      if (expectedChecksum !== undefined) {
        stage = 'verifying response checksum';
        const errors = Err.errors();
        const module = await operation.race(deps.loadChecksum());
        operation.throwIfStopped();
        checksum = module.verifyChecksum(bytes, expectedChecksum, errors);
        operation.throwIfStopped();

        if (!checksum.valid) {
          const cause = errors.toError() ?? Err.std('Checksum verification failed');
          return failureResponse({
            method,
            safeUrl,
            status: 412,
            statusText: 'Pre-condition failed (checksum-mismatch)',
            headers: response.headers,
            checksum,
            cause,
          });
        }
      }

      stage = 'decoding response';
      const data = await operation.race(args.decode(bytes, response));
      operation.throwIfStopped();

      return {
        ok: true,
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
        data,
        error: undefined,
        checksum,
        requestedUrl,
        finalUrl: current.href,
      };
    }
  } catch {
    // Rejection can skip a checkpoint and settle before the deadline timer runs.
    operation.checkDeadline();
    const terminal = operation.terminal;
    if (terminal === CANCELLED) {
      return failureResponse({
        method,
        safeUrl,
        status: 499,
        statusText: 'Fetch operation cancelled before completing',
        headers: responseHeaders,
        cause: Err.std('Fetch operation cancelled before completing', { name: 'HttpError' }),
      });
    }

    if (isPolicyFailure(terminal)) {
      return policyFailureResponse(method, safeUrl, terminal.policyFailure);
    }

    return failureResponse({
      method,
      safeUrl,
      status: 520,
      statusText: 'HTTP Client Error',
      headers: responseHeaders,
      cause: Err.std(`Failed while ${stage}: ${safeUrl}`, { name: 'HttpError' }),
    });
  } finally {
    operation.dispose();
  }
}
