import { Is, type t, Time } from './common.ts';
import { evaluateChromeTarget } from './u.chrome.protocol.ts';
import {
  canonicalScope,
  observeInterval,
  type ScenarioInput,
  workerState,
} from './u.service-worker.input.ts';

type ObservationClock = {
  now: () => number;
  wait: (msecs: t.Msecs) => Promise<unknown>;
};

const HARD_MAX_SNAPSHOT_STRING_LENGTH = 4_096;
const MAX_REGISTRATIONS = 100;
const MAX_CACHE_NAMES = 200;

const SNAPSHOT_EXPRESSION = String.raw`(async () => {
  const serviceWorkerApi = 'serviceWorker' in navigator;
  const cacheStorageApi = 'caches' in globalThis;
  const registrations = serviceWorkerApi ? await navigator.serviceWorker.getRegistrations() : [];
  const cacheNames = cacheStorageApi ? await caches.keys() : [];
  const clip = (value) => {
    const text = String(value);
    return text.length > __MAX_STRING_LENGTH__ ? text.slice(0, __MAX_STRING_LENGTH__) : text;
  };
  let stringsTruncated = false;
  const bounded = (value) => {
    const text = String(value);
    if (text.length > __MAX_STRING_LENGTH__) stringsTruncated = true;
    return clip(text);
  };
  const boundedWorker = (value) => value
    ? ({ scriptURL: bounded(value.scriptURL), state: bounded(value.state) })
    : undefined;
  const result = {
    href: bounded(location.href),
    origin: bounded(location.origin),
    available: { serviceWorker: serviceWorkerApi, cacheStorage: cacheStorageApi },
    controller: serviceWorkerApi ? boundedWorker(navigator.serviceWorker.controller) : undefined,
    registrations: registrations.slice(0, __MAX_REGISTRATIONS__).map((registration) => ({
      scope: bounded(registration.scope),
      updateViaCache: bounded(registration.updateViaCache),
      installing: boundedWorker(registration.installing),
      waiting: boundedWorker(registration.waiting),
      active: boundedWorker(registration.active),
    })),
    cacheNames: [...cacheNames].sort().slice(0, __MAX_CACHE_NAMES__).map(bounded),
    truncated: {
      registrations: registrations.length > __MAX_REGISTRATIONS__,
      cacheNames: cacheNames.length > __MAX_CACHE_NAMES__,
      strings: false,
    },
  };
  result.truncated.strings = stringsTruncated;
  return result;
})()`
  .replaceAll('__MAX_REGISTRATIONS__', String(MAX_REGISTRATIONS))
  .replaceAll('__MAX_CACHE_NAMES__', String(MAX_CACHE_NAMES))
  .replaceAll('__MAX_STRING_LENGTH__', String(HARD_MAX_SNAPSHOT_STRING_LENGTH));

export async function pollObservation(
  cdp: t.Browser.Chrome.Cdp.ProtocolClient,
  sessionId: string,
  origin: string,
  step: t.Browser.ServiceWorker.Step.Observe,
  input: Pick<ScenarioInput, 'timeout' | 'pollInterval'>,
  deadline: number,
  clock: ObservationClock = { now: () => Time.now.timestamp, wait: Time.wait },
) {
  const interval = observeInterval(step.interval, input.pollInterval);
  let attempts = 0;
  // Always collect one snapshot. The polling deadline gates retries, not in-flight CDP work.
  let observation = await snapshot(cdp, sessionId, origin, input.timeout);

  while (true) {
    attempts += 1;
    if (matchesExpectation(observation, step.expect, origin)) {
      return { matched: true, attempts, observation } as const;
    }
    const budget = deadline - clock.now();
    if (budget < 1) return { matched: false, attempts, observation } as const;
    await clock.wait(Math.min(interval, budget));
    const afterWait = deadline - clock.now();
    if (afterWait < 1) return { matched: false, attempts, observation } as const;
    observation = await snapshot(cdp, sessionId, origin, input.timeout);
  }
}

export async function snapshot(
  cdp: t.Browser.Chrome.Cdp.ProtocolClient,
  sessionId: string,
  expectedOrigin: string,
  timeout: t.Msecs,
): Promise<t.Browser.ServiceWorker.Observation> {
  const raw = await evaluateChromeTarget<unknown>(cdp, sessionId, SNAPSHOT_EXPRESSION, timeout);
  if (!Is.record(raw) || !Is.str(raw.href) || !Is.str(raw.origin)) {
    throw new Error('Browser Service Worker snapshot returned an invalid shape.');
  }
  boundedString(raw.href, 'snapshot href');
  boundedString(raw.origin, 'snapshot origin');

  if (raw.origin !== expectedOrigin) {
    throw new Error('Browser Service Worker snapshot escaped its fixed origin.');
  }

  const { registrations: rawRegistrations } = raw;
  if (!Is.array(rawRegistrations)) return invalidSnapshot('registrations');
  const registrations = rawRegistrations.map(parseRegistration);

  const { cacheNames: rawCacheNames } = raw;
  if (!Is.array(rawCacheNames) || !rawCacheNames.every(Is.str)) {
    return invalidSnapshot('cache names');
  }
  const cacheNames = Object.freeze(rawCacheNames.map((name) => boundedString(name, 'cache name')));
  const controller = raw.controller === undefined ? undefined : parseWorker(raw.controller);
  const truncated = parseTruncation(raw.truncated);
  const available = parseAvailability(raw.available);
  const identity = { href: raw.href, origin: raw.origin, available };
  const evidence = { registrations: Object.freeze(registrations), cacheNames, truncated };
  if (controller !== undefined) return Object.freeze({ ...identity, controller, ...evidence });
  return Object.freeze({ ...identity, ...evidence });
}

function matchesExpectation(
  observation: t.Browser.ServiceWorker.Observation,
  expectation: t.Browser.ServiceWorker.Expectation,
  origin: string,
) {
  if (observation.truncated.strings) return false;
  if (expectation.kind === 'cache') {
    if (!observation.available.cacheStorage) return false;
    const present = observation.cacheNames.includes(expectation.name);
    if (!present && observation.truncated.cacheNames) return false;
    return expectation.state === 'present' ? present : !present;
  }
  if (!observation.available.serviceWorker) return false;
  if (expectation.kind === 'registrations') {
    if (observation.truncated.registrations) return false;
    return observation.registrations.length === expectation.count;
  }
  if (expectation.kind === 'controller') {
    return expectation.state === 'present'
      ? observation.controller?.scriptURL === expectation.scriptURL
      : observation.controller === undefined;
  }

  const scope = canonicalScope(expectation.scope, origin);
  const registration = observation.registrations.find((item) => item.scope === scope);
  if (expectation.kind === 'registration') {
    if (!registration && observation.truncated.registrations) return false;
    return expectation.state === 'present'
      ? registration !== undefined
      : registration === undefined;
  }

  if (!registration && observation.truncated.registrations) return false;
  const worker = registration?.[expectation.slot];
  if (expectation.state === 'absent') return worker === undefined;
  return worker?.state === expectation.state && worker.scriptURL === expectation.scriptURL;
}

function parseAvailability(input: unknown) {
  if (!Is.record(input) || !Is.bool(input.serviceWorker) || !Is.bool(input.cacheStorage)) {
    return invalidSnapshot('API availability evidence');
  }
  return Object.freeze({
    serviceWorker: input.serviceWorker,
    cacheStorage: input.cacheStorage,
  });
}

function parseTruncation(input: unknown) {
  if (
    !Is.record(input) || !Is.bool(input.registrations) || !Is.bool(input.cacheNames) ||
    !Is.bool(input.strings)
  ) {
    return invalidSnapshot('truncation evidence');
  }
  return Object.freeze({
    registrations: input.registrations,
    cacheNames: input.cacheNames,
    strings: input.strings,
  });
}

function parseRegistration(input: unknown): t.Browser.ServiceWorker.Registration {
  if (!Is.record(input) || !Is.str(input.scope) || !Is.str(input.updateViaCache)) {
    return invalidSnapshot('registration');
  }
  const registration: t.Mutable<t.Browser.ServiceWorker.Registration> = {
    scope: boundedString(input.scope, 'registration scope'),
    updateViaCache: boundedString(input.updateViaCache, 'registration updateViaCache'),
  };
  for (const slot of ['installing', 'waiting', 'active'] as const) {
    const worker = input[slot];
    if (worker !== undefined) registration[slot] = parseWorker(worker);
  }
  return Object.freeze(registration);
}

function parseWorker(input: unknown): t.Browser.ServiceWorker.Worker {
  if (!Is.record(input) || !Is.str(input.scriptURL) || !Is.str(input.state)) {
    return invalidSnapshot('worker');
  }
  return Object.freeze({
    scriptURL: boundedString(input.scriptURL, 'worker script URL'),
    state: workerState(input.state),
  });
}

function boundedString(input: string, label: string) {
  if (input.length > HARD_MAX_SNAPSHOT_STRING_LENGTH) {
    throw new Error(
      `Browser Service Worker ${label} exceeded ${HARD_MAX_SNAPSHOT_STRING_LENGTH} characters.`,
    );
  }
  return input;
}

function invalidSnapshot(field: string): never {
  throw new Error(`Browser Service Worker snapshot returned invalid ${field}.`);
}
