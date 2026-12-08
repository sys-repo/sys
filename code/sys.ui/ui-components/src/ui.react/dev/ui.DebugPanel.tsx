import { css, type t } from './common.ts';
import { DevCaption } from './ui.Caption.tsx';

const Caption: t.FC<t.Dev.Caption.Props> = ({ children, style }) => (
  <DevCaption style={css({ marginTop: 12, marginBottom: 4 }, style)}>{children}</DevCaption>
);

export const DevDebugPanel: t.Dev.DebugPanel.Lib = { Caption };
