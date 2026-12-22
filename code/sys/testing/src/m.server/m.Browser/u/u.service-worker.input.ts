import { Is, Num, type t } from './common.ts';
import { assertChromeExecutableInput } from './u.chrome.executable.ts';

const DEFAULT_TIMEOUT = 15_000;
const DEFAULT_SETTLE = 100;
const DEFAULT_POLL_INTERVAL = 100;
const DEFAULT_MAX_DIAGNOSTICS = 50;
const DEFAULT_MAX_DIAGNOSTIC_LENGTH = 500;
export const HARD_MAX_TIMEOUT = 60_000;
const HARD_MAX_SETTLE = 5_000;
const HARD_MAX_POLL_INTERVAL = 5_000;
const HARD_MAX_STEPS = 100;
const HARD_MAX_DIAGNOSTICS = 200;
const HARD_MAX_DIAGNOSTIC_LENGTH = 2_000;
const HARD_MAX_INPUT_LENGTH = 4_096;

export type ScenarioInput = {
  readonly steps: readonly t.Browser.ServiceWorker.Step[];
  readonly executablePath?: t.StringAbsolutePath;
  readonly timeout: t.Msecs;
  readonly settle: t.Msecs;
  readonly pollInterval: t.Msecs;
  readonly maxDiagnostics: number;
  readonly maxDiagnosticLength: number;
};

export function normalizeOptions(options: t.Browser.ServiceWorker.Scenario.Options): ScenarioInput {
  const given = Is.record(options) ? options.steps : undefined;
  const source = Is.array(given) ? given : undefined;
  const length = source?.length;
  if (!source || !Num.Is.safeInt(length) || length < 1) {
    throw new TypeError('Browser.ServiceWorker.scenario requires a non-empty steps array.');
  }
  if (length > HARD_MAX_STEPS) {
    throw new TypeError(`Browser scenario steps must not exceed ${HARD_MAX_STEPS}.`);
  }

  // Read by index into an owned array without invoking caller array methods or species.
  const steps = Array.from({ length }, (_, index) => normalizeStep(source[index]));
  if (steps[0].kind !== 'navigate') {
    throw new TypeError('Browser.ServiceWorker.scenario must begin with navigate.');
  }

  return Object.freeze({
    steps: Object.freeze(steps),
    executablePath: normalizeExecutablePath(options.executablePath),
    timeout: positiveInt(options.timeout, DEFAULT_TIMEOUT, 'timeout', HARD_MAX_TIMEOUT),
    settle: nonNegativeInt(options.settle, DEFAULT_SETTLE, 'settle', HARD_MAX_SETTLE),
    pollInterval: positiveInt(
      options.pollInterval,
      DEFAULT_POLL_INTERVAL,
      'poll interval',
      HARD_MAX_POLL_INTERVAL,
    ),
    maxDiagnostics: positiveInt(
      options.maxDiagnostics,
      DEFAULT_MAX_DIAGNOSTICS,
      'max diagnostics',
      HARD_MAX_DIAGNOSTICS,
    ),
    maxDiagnosticLength: positiveInt(
      options.maxDiagnosticLength,
      DEFAULT_MAX_DIAGNOSTIC_LENGTH,
      'max diagnostic length',
      HARD_MAX_DIAGNOSTIC_LENGTH,
    ),
  });
}

function normalizeExecutablePath(input: unknown): t.StringAbsolutePath | undefined {
  if (input === undefined) return undefined;
  assertChromeExecutableInput(input);
  return input;
}

function normalizeStep(input: unknown): t.Browser.ServiceWorker.Step {
  const step = Is.record(input) ? input : undefined;
  const kind = step?.kind;
  if (!step || !Is.str(kind)) throw new TypeError('Invalid browser scenario step.');
  if (kind === 'navigate') {
    const { url } = step;
    if (Is.str(url)) return Object.freeze({ kind, url: boundedInput(url, 'navigate URL') });
  }
  if (kind === 'reload') return Object.freeze({ kind });
  if (kind === 'update') {
    const { scope } = step;
    if (Is.str(scope)) return Object.freeze({ kind, scope: boundedInput(scope, 'update scope') });
  }
  if (kind === 'observe') return normalizeObserveStep(step);
  throw new TypeError(`Invalid browser scenario step: ${kind}.`);
}

function normalizeObserveStep(step: Record<string, unknown>): t.Browser.ServiceWorker.Step.Observe {
  const { expect } = step;
  if (!Is.record(expect)) throw new TypeError('Invalid browser scenario step: observe.');

  const action: t.Browser.ServiceWorker.Step.Observe = {
    kind: 'observe',
    expect: normalizeExpectation(expect),
  };
  const { timeout, interval } = step;
  if (timeout !== undefined) {
    action.timeout = positiveInt(timeout, 0, 'observe timeout', HARD_MAX_TIMEOUT);
  }
  if (interval !== undefined) action.interval = observeInterval(interval, 0);
  return Object.freeze(action);
}

function normalizeExpectation(input: Record<string, unknown>): t.Browser.ServiceWorker.Expectation {
  const { kind } = input;
  if (!Is.str(kind)) throw new TypeError('Invalid browser observation expectation.');

  if (kind === 'registrations') {
    const { count } = input;
    if (Num.Is.safeInt(count) && count >= 0) return Object.freeze({ kind, count });
  }
  if (kind === 'controller') {
    const { state } = input;
    if (state === 'absent') return Object.freeze({ kind, state });
    if (state === 'present') {
      const { scriptURL } = input;
      if (Is.str(scriptURL)) {
        return Object.freeze({ kind, state, scriptURL: canonicalScriptUrl(scriptURL) });
      }
    }
  }
  if (kind === 'cache') {
    const { name, state } = input;
    if (Is.str(name) && name && (state === 'present' || state === 'absent')) {
      return Object.freeze({ kind, name: boundedInput(name, 'cache name'), state });
    }
  }
  if (kind === 'registration') {
    const { scope, state } = input;
    if (Is.str(scope) && (state === 'present' || state === 'absent')) {
      return Object.freeze({ kind, scope: boundedInput(scope, 'registration scope'), state });
    }
  }
  if (kind === 'worker') {
    const { scope, slot, state } = input;
    if (Is.str(scope) && (slot === 'installing' || slot === 'waiting' || slot === 'active')) {
      if (state === 'absent') {
        return Object.freeze({ kind, scope: boundedInput(scope, 'worker scope'), slot, state });
      }
      const admitted = Is.str(state) ? workerState(state) : undefined;
      if (admitted !== undefined && state === admitted) {
        const { scriptURL } = input;
        if (Is.str(scriptURL)) {
          return Object.freeze({
            kind,
            scope: boundedInput(scope, 'worker scope'),
            slot,
            state: admitted,
            scriptURL: canonicalScriptUrl(scriptURL),
          });
        }
      }
    }
  }
  throw new TypeError(`Invalid browser observation expectation: ${kind}.`);
}

export function canonicalHttpUrl(input: string, fixedOrigin?: string) {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    throw new TypeError('Browser scenario navigate URL must be absolute HTTP(S).');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new TypeError('Browser scenario navigate URL must use HTTP(S).');
  }
  if (url.username || url.password) {
    throw new TypeError('Browser scenario navigate URL must not contain credentials.');
  }
  if (fixedOrigin && url.origin !== fixedOrigin) {
    throw new TypeError('Browser scenario navigation must remain on its fixed origin.');
  }
  return url;
}

export function canonicalScope(input: string, origin: string) {
  let scope: URL;
  try {
    scope = new URL(input, origin);
  } catch {
    throw new TypeError('Browser scenario update scope is invalid.');
  }
  if (scope.origin !== origin) {
    throw new TypeError('Browser scenario update scope must remain on its fixed origin.');
  }
  scope.hash = '';
  return scope.href;
}

export function workerState(input: string): t.Browser.ServiceWorker.Worker.State {
  switch (input) {
    case 'parsed':
    case 'installing':
    case 'installed':
    case 'activating':
    case 'activated':
    case 'redundant':
      return input;
    default:
      return 'unknown';
  }
}

export function observeInterval(input: unknown, fallback: number) {
  return positiveInt(input, fallback, 'observe interval', HARD_MAX_POLL_INTERVAL);
}

function canonicalScriptUrl(input: string) {
  const url = canonicalHttpUrl(boundedInput(input, 'worker script URL'));
  url.hash = '';
  return url.href;
}

function positiveInt(input: unknown, fallback: number, label: string, maximum: number) {
  if (input === undefined) return fallback;
  if (!Num.Is.safeInt(input) || input < 1 || input > maximum) {
    throw new TypeError(`Browser scenario ${label} must be an integer from 1 to ${maximum}.`);
  }
  return input;
}

function nonNegativeInt(input: unknown, fallback: number, label: string, maximum: number) {
  if (input === undefined) return fallback;
  if (!Num.Is.safeInt(input) || input < 0 || input > maximum) {
    throw new TypeError(`Browser scenario ${label} must be an integer from 0 to ${maximum}.`);
  }
  return input;
}

function boundedInput(input: string, label: string) {
  if (input.length > HARD_MAX_INPUT_LENGTH) {
    throw new TypeError(
      `Browser scenario ${label} must not exceed ${HARD_MAX_INPUT_LENGTH} characters.`,
    );
  }
  return input;
}
