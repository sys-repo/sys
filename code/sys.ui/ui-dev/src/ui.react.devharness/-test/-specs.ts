/**
 * @module
 * Sample specs used to demonstrate the DevHarness and
 * execercise each of the testing scenarios it enables
 * at this level.
 */
import type { t } from './common.ts';
export { Harness } from '../mod.ts';

/**
 * Actual specs for the DevHarness modules themselves.
 */
export const ModuleSpecs = {
  'sys.ui.dev.Harness': () => import('../ui/Harness/-spec/-SPEC.tsx'),
  'sys.ui.dev.Harness.EdgeReveal': () => import('../ui/Harness/-spec/-SPEC.EdgeReveal.tsx'),
  'sys.ui.dev.ModuleList': () => import('../ui/ModuleList/-SPEC.tsx'),
} as t.SpecImports;

/**
 * Sample specs that demonstrate various normal and edge conditions.
 */
export const SampleSpecs = {
  'dev.sample.MySample': () => import('./sample.specs/-SPEC.MySample.tsx'),
  'dev.sample.DevTools': () => import('./sample.DevTools/-SPEC.tsx'),
  'dev.sample.Size': () => import('./sample.specs/-SPEC.Size.tsx'),
  'dev.sample.Empty': () => import('./sample.specs/-SPEC.Empty.tsx'),
  //
  // 'dev.sample.Error': () => import('./sample.specs/-SPEC.Error.tsx'),
  // 'dev.sample.Fail': () => import('./sample.specs/-SPEC.Fail.tsx'),
} as t.SpecImports;

/**
 * Union of `ModuleSpecs` and `SampleSpecs`.
 */
export const Specs = {
  ...ModuleSpecs,
  ...SampleSpecs,
} as t.SpecImports;
