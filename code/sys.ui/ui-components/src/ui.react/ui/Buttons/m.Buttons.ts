import { CopyButton } from '../Buttons.Copy/mod.ts';
import { DisclosureButton } from '../Buttons.Disclosure/mod.ts';
import { IconButtons as Icons } from '../Buttons.Icons/mod.ts';
import { Switch } from '../Buttons.Switch/mod.ts';
import type { t } from './common.ts';

/** Button family composition surface. */
export const Buttons: t.Buttons.Lib = {
  Copy: CopyButton,
  Disclosure: DisclosureButton.UI,
  Icons,
  Switch,
};
