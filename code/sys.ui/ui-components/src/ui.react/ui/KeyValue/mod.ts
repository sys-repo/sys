/**
 * @module
 * Display labels and values side by side, with optional groups and keyboard navigation.
 */
import type { t } from './common.ts';
import { Switches } from '../KeyValue.Switches/mod.ts';
import { Cursor } from './m.Cursor/mod.ts';
import { fromObject } from './u/mod.ts';
import { KeyValue as UI } from './ui.tsx';
import { ActionButton } from './ui/ui.ActionButton.tsx';
import { EmptyValue } from './ui/ui.EmptyValue.tsx';

/**
 * Use `UI` for labeled values and `Switches.UI` for on/off settings.
 */
export const KeyValue: t.KeyValue.Lib = {
  UI,
  ActionButton,
  EmptyValue,
  Cursor,
  Switches,
  fromObject,
};
