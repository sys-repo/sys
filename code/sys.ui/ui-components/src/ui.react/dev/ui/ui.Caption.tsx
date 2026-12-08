import { css, type t } from '../common.ts';

/** A quiet caption with no heading semantics or built-in spacing. */
export const DevCaption: t.FC<t.Dev.Caption.Props> = ({ children, style }) => {
  return <div className={css({ fontSize: 12, opacity: 0.3 }, style).class}>{children}</div>;
};

/** Panel spacing for a caption above a group of controls. */
export const DevPanelCaption: t.FC<t.Dev.Caption.Props> = ({ children, style }) => {
  return <DevCaption style={css({ marginTop: 12, marginBottom: 4 }, style)}>{children}</DevCaption>;
};
