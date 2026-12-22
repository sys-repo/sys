import { Err, Is, Json, Num, Str, type t, Time } from './common.ts';
import {
  attachChromeTarget,
  enableChromeTarget,
  evaluateChromeTarget,
  guardChromeTargetOrigin,
  navigateChromeTarget,
  reloadChromeTarget,
} from './u.chrome.protocol.ts';
import { openChromeSession } from './u.chrome.session.ts';
import { collectScenarioDiagnostics } from './u.service-worker.diagnostics.ts';
import {
  canonicalHttpUrl,
  canonicalScope,
  HARD_MAX_TIMEOUT,
  normalizeOptions,
  type ScenarioInput,
} from './u.service-worker.input.ts';
import { pollObservation, snapshot } from './u.service-worker.observe.ts';
import { createResultRecorder } from './u.service-worker.result.ts';

const UPDATE_EXPRESSION = String.raw`(async (scope) => {
  const registrations = 'serviceWorker' in navigator
    ? await navigator.serviceWorker.getRegistrations()
    : [];
  const matches = registrations.filter((registration) => registration.scope === scope);
  if (matches.length !== 1) return { matches: matches.length, requested: false };
  try {
    await matches[0].update();
    return { matches: 1, requested: true };
  } catch (cause) {
    const error = cause && typeof cause === 'object' ? cause : undefined;
    return {
      matches: 1,
      requested: true,
      error: String(error?.message ?? cause ?? 'Service Worker update failed'),
    };
  }
})(__SCOPE__)`;

export async function serviceWorkerScenario(
  options: t.Browser.ServiceWorker.Scenario.Options,
): Promise<t.Browser.ServiceWorker.Scenario.Result> {
  const input = normalizeOptions(options);
  const session = await openChromeSession({ executablePath: input.executablePath });
  let primary: unknown;
  let result: t.Browser.ServiceWorker.Scenario.Result | undefined;

  try {
    result = await runScenario(session.cdp, input);
  } catch (cause) {
    primary = Err.normalize(cause);
  }

  if (primary !== undefined) result = undefined;
  await session.close(primary);
  if (!result) throw new Error('Browser Service Worker scenario settled without result evidence.');
  return result;
}

/** Internal scenario runner over an open browser session's protocol client. */
export async function runScenario(cdp: t.Browser.Chrome.Cdp.ProtocolClient, input: ScenarioInput) {
  const target = await attachChromeTarget(cdp);
  const diagnostics = collectScenarioDiagnostics(target.sessionId, input);
  const result = createResultRecorder(input.steps.length);
  let origin: string | undefined;
  let originGuard: Awaited<ReturnType<typeof guardChromeTargetOrigin>> | undefined;

  cdp.on(diagnostics.onMessage);
  await enableChromeTarget(cdp, target.sessionId);

  const settleOriginGuard = async (deadline: number) => {
    if (!originGuard) return;
    await originGuard.settle(remaining(deadline, 'origin guard'));
  };
  const recordStep = (
    index: number,
    action: t.Browser.ServiceWorker.Step,
    outcome: t.Browser.ServiceWorker.Step.Outcome,
    observation: t.Browser.ServiceWorker.Observation,
  ) => result.record({ index, action, outcome, observation, diagnostics: diagnostics.takeStep() });

  for (const [index, action] of input.steps.entries()) {
    let outcome: t.Browser.ServiceWorker.Step.Outcome;
    let observation: t.Browser.ServiceWorker.Observation;
    const actionTimeout = action.kind === 'observe'
      ? action.timeout ?? input.timeout
      : input.timeout;
    const actionDeadline = Time.now.timestamp + actionTimeout;

    try {
      if (action.kind === 'navigate') {
        const targetUrl = canonicalHttpUrl(action.url, origin);
        if (!origin) {
          const admittedOrigin = targetUrl.origin;
          originGuard = await guardChromeTargetOrigin(
            cdp,
            target.sessionId,
            target.mainFrameId,
            admittedOrigin,
          );
          origin = admittedOrigin;
        }
        await navigateChromeTarget(
          cdp,
          target.sessionId,
          target.mainFrameId,
          targetUrl.href,
          remaining(actionDeadline, 'navigation'),
        );
        await settleOriginGuard(actionDeadline);
        outcome = Object.freeze({ kind: 'completed' });
      } else if (action.kind === 'reload') {
        assertOriginFixed(origin);
        await reloadChromeTarget(
          cdp,
          target.sessionId,
          target.mainFrameId,
          remaining(actionDeadline, 'reload'),
        );
        await settleOriginGuard(actionDeadline);
        outcome = Object.freeze({ kind: 'completed' });
      } else if (action.kind === 'update') {
        assertOriginFixed(origin);
        const scope = canonicalScope(action.scope, origin);
        const update = await evaluateChromeTarget<unknown>(
          cdp,
          target.sessionId,
          UPDATE_EXPRESSION.replace('__SCOPE__', () => Json.stringify(scope, 0)),
          remaining(actionDeadline, 'update'),
        );
        outcome = freezeUpdateOutcome(scope, update);
      } else {
        assertOriginFixed(origin);
        const observed = await pollObservation(
          cdp,
          target.sessionId,
          origin,
          action,
          input,
          actionDeadline,
        );
        // A completed snapshot may outlive the polling deadline; guard checks remain mandatory.
        if (observed.matched) await originGuard?.settle(input.timeout);
        const outcome = Object.freeze({
          kind: 'observed',
          matched: observed.matched,
          attempts: observed.attempts,
        });
        recordStep(index, action, outcome, observed.observation);
        if (!observed.matched) break;
        continue;
      }

      await waitBounded(
        input.settle,
        remaining(actionDeadline, 'action settlement'),
        'action settlement',
      );
      observation = await snapshot(
        cdp,
        target.sessionId,
        origin!,
        remaining(actionDeadline, 'action snapshot'),
      );
      await settleOriginGuard(actionDeadline);
    } catch (cause) {
      throw diagnostics.actionError(cause);
    }

    recordStep(index, action, outcome, observation);
  }

  if (originGuard) await originGuard.close(HARD_MAX_TIMEOUT);
  await Time.wait(0);
  return result.finish(origin!, diagnostics.finish());
}

function freezeUpdateOutcome(scope: string, input: unknown) {
  const raw = Is.record(input) ? input : undefined;
  const matches = raw?.matches;
  const requested = raw?.requested;
  if (!Num.Is.safeInt(matches) || matches < 0 || !Is.bool(requested)) {
    throw new Error('Browser Service Worker update returned an invalid shape.');
  }
  const outcome = { kind: 'update' as const, scope, matches, requested };
  const error = raw?.error;
  if (Is.str(error)) return Object.freeze({ ...outcome, error: Str.truncate(error, 500) });
  return Object.freeze(outcome);
}

function remaining(deadline: number, label: string) {
  const value = deadline - Time.now.timestamp;
  if (value < 1) throw new Error(`Browser Service Worker ${label} timed out.`);
  return value;
}

async function waitBounded(wait: number, budget: number, label: string) {
  if (wait > budget) throw new Error(`Browser Service Worker ${label} exceeds its timeout.`);
  await Time.wait(wait);
}

function assertOriginFixed(origin?: string): asserts origin is string {
  if (!origin) throw new TypeError('Browser scenario must establish origin with navigate first.');
}
