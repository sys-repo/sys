import { css, type t } from './common.ts';

/** A quiet caption with no heading semantics or built-in spacing. */
export const DevCaption: t.FC<t.Dev.Caption.Props> = ({ children, style }) => (
  <div className={css({ fontSize: 12 }, style).class}>{children}</div>
);
