import type { t } from './common.ts';

/**
 * Ring indicator for indeterminate activity.
 */
export declare namespace RingSpinner {
  export type Lib = { readonly UI: t.FC<Props> };
  export type Props = {
    theme?: t.CommonTheme;
    style?: t.Style.Input;
  };
}
