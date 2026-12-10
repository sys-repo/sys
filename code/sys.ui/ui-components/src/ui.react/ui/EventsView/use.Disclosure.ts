import { useId, useState } from 'react';
import type { t } from './common.ts';
import { shownCount } from './u.ts';

type Props = Pick<t.EventsView.ValueProps, 'items' | 'tail' | 'disclosure'>;

/** Reset only local expansion when its lifetime ends; keep the rendered frame mounted. */
export function useDisclosure(props: Props): t.Panel | undefined {
  const { items, tail, disclosure } = props;
  const controls = useId();
  const [localOpen, setLocalOpen] = useState(false);
  const hasItems = items.length > 0;
  if (localOpen && (!hasItems || disclosure)) setLocalOpen(false);
  if (!hasItems || shownCount(items.length, tail) === 0) return undefined;

  const expanded = disclosure?.expanded ?? localOpen;
  const onToggle = disclosure
    ? () => disclosure.onToggle(!expanded)
    : () => setLocalOpen((prev) => !prev);
  return { controls, expanded, onToggle };
}
