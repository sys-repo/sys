import { Is as LangIs, type t } from '../common.ts';
import type { DevIsLib } from './t.ts';

import { Is as Base } from '@sys/testing/spec';

export const Is: DevIsLib = {
  ...Base,

  nil(input?: any) {
    return input === undefined || input === null;
  },

  ctx(input: any): input is t.DevCtx {
    if (input === null || typeof input !== 'object') return false;
    const obj = input as t.DevCtx;
    return (
      LangIs.func(obj.toObject) &&
      LangIs.func(obj.run) &&
      LangIs.func(obj.redraw) &&
      typeof obj['subject'] === 'object' &&
      typeof obj['host'] === 'object' &&
      typeof obj['debug'] === 'object'
    );
  },
} as const;
