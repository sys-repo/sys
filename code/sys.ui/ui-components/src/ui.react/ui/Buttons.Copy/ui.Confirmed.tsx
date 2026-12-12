import type { t } from './common.ts';
import { CopyButton } from './ui.tsx';
import { useAction } from './use.Action.ts';

/**
 * Own confirmation for one Copy control.
 */
export const Confirmed: t.FC<t.CopyButton.ConfirmedProps> = (props) => {
  const { onCopy } = props;
  const { activate, status } = useAction(onCopy);
  return <CopyButton {...props} onCopy={onCopy ? activate : undefined} status={status} />;
};
