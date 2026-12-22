import type { t } from './common.ts';
import { loadChrome } from './u/u.chrome.ts';

/** Load one URL in an isolated browser and report its runtime errors. */
export const load: t.Browser.Lib['load'] = (url, options = {}) => {
  const browser = options.browser ?? 'Chrome';
  if (browser === 'Chrome') return loadChrome(url, options);
  return Promise.reject(new Error(`Unsupported browser: ${browser}`));
};
