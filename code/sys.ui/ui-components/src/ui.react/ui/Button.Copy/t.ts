import type { t } from './common.ts';

/** Types for the clipboard-button scaffold. */
export declare namespace CopyButton {
  /** Internal component entry point. */
  export type Lib = { readonly UI: t.FC<Props> };

  /** Presentation options for the placeholder. */
  export type Props = {
    debug?: boolean;
    theme?: t.CommonTheme;
    style?: t.Style.Input;
  };
}
