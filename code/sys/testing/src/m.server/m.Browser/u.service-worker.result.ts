import { Json, type t } from './common.ts';

type StepResult = t.Browser.ServiceWorker.Step.Result;
type ScenarioResult = t.Browser.ServiceWorker.Scenario.Result;

const HARD_MAX_RESULT_BYTES = 512_000;

export function createResultRecorder(expectedSteps: number) {
  const steps: StepResult[] = [];
  let retainedBytes = 0;

  return {
    record(step: StepResult) {
      const owned = Object.freeze(step);
      const bytes = retainedBytes + compactJsonBytes(owned);
      assertResultBytes(bytes);
      steps.push(owned);
      retainedBytes = bytes;
    },
    finish(origin: string, diagnostics: t.Browser.ServiceWorker.Diagnostics): ScenarioResult {
      const hasErrors = diagnostics.omittedErrors > 0 ||
        diagnostics.entries.some((entry) => entry.level === 'error');
      const result: ScenarioResult = Object.freeze({
        ok: steps.length === expectedSteps && steps.every(stepSucceeded) && !hasErrors,
        browser: 'Chrome',
        origin,
        steps: Object.freeze(steps),
        diagnostics,
        attestation: 'controlled-run-only',
      });
      // Step diagnostics may recur in the aggregate. Count each independently so the JSON
      // facade does not replace those repeated references with a circular marker.
      const envelopeBytes = compactJsonBytes({ ...result, steps: [] });
      const separators = Math.max(0, steps.length - 1);
      assertResultBytes(envelopeBytes + retainedBytes + separators);
      return result;
    },
  };
}

function stepSucceeded({ observation, outcome }: StepResult) {
  const { available, truncated } = observation;
  if (!available.serviceWorker || !available.cacheStorage) return false;
  if (truncated.registrations || truncated.cacheNames || truncated.strings) return false;
  if (outcome.kind === 'observed') return outcome.matched;
  if (outcome.kind === 'update') {
    return outcome.matches === 1 && outcome.requested && !outcome.error;
  }
  return true;
}

function compactJsonBytes(value: StepResult | ScenarioResult) {
  return new TextEncoder().encode(Json.stringify(value, 0)).byteLength;
}

function assertResultBytes(bytes: number) {
  if (bytes > HARD_MAX_RESULT_BYTES) {
    throw new Error(`Browser Service Worker result exceeded ${HARD_MAX_RESULT_BYTES} bytes.`);
  }
}
