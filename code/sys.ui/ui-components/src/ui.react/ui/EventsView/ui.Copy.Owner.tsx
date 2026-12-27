import { useImperativeHandle, useLayoutEffect } from 'react';
import { Buttons } from '../Buttons/mod.ts';
import type { t } from './common.ts';

type Props = {
  readonly id: string;
  readonly write: t.CopyButton.OnCopy;
  readonly action: React.Ref<t.CopyButton.OnCopy>;
  readonly report: (id: string, status?: t.CopyButton.Status) => void;
};

/** One keyed write lifetime. Both row triggers call the same action without adding a DOM node. */
export function CopyOwner({ id, write, action, report }: Props) {
  const { activate, status } = Buttons.Copy.useAction(write);
  useImperativeHandle(action, () => activate);
  useLayoutEffect(() => {
    if (status.kind === 'idle') return;
    report(id, status);
    return () => report(id);
  }, [id, status, report]);
  return null;
}
