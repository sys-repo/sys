import type { t } from './common.ts';

type Id = string;

/**
 * State of the loaded spec.
 */
export type DevInfo = {
  instance: { kind: 'dev:harness'; session: Id; bus: Id };
  spec?: t.TestSuiteModel;
  env?: t.DevEnvVars;
  render: DevInfoRender;
  run: { count: number; results?: t.TestSuiteRunResponse };
};

/**
 * Info used to render a spec.
 */
export type DevInfoRender = {
  revision: { props: number };
  props?: t.DevRenderProps;
};

/**
 * Mutates an immutable DevInfo object.
 */
export type DevInfoMutater = (draft: t.DevInfo) => t.IgnoredResult;

/**
 * Info props mutator.
 */
export type DevInfoPropsMutater = (draft: t.DevRenderProps) => t.IgnoredResult;

/**
 * Info change message kinds.
 */
export type DevInfoChangeMessage =
  | 'props:write'
  | 'context:init'
  | 'spec:load'
  | 'run:all'
  | 'run:subset'
  | 'reset';
