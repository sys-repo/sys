import type { t } from './common.ts';
import { serviceWorkerScenario } from './u/u.service-worker.ts';

/** Fixed Service Worker lifecycle observations in one isolated browser profile. */
export const ServiceWorker: t.Browser.ServiceWorker.Lib = Object.freeze({
  scenario: serviceWorkerScenario,
});
