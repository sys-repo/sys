import { Obj } from '../common.ts';
import type * as t from './t.ts';
import { createSpinner } from './u.create.ts';

export const spinnerAdapter: t.FakeSpinner.Lib['adapter'] = (args = {}) => {
  const spinner = args.spinner ?? createSpinner();
  const calls: t.FakeSpinner.AdapterCall[] = [];
  const create: t.FakeSpinner.Adapter['create'] = (text, options) => {
    calls.push({
      text,
      options: options === undefined ? undefined : Obj.clone(options),
    });
    return spinner;
  };
  return { spinner, calls, create };
};
