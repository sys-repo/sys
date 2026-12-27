import type { t } from './common.ts';

export type * from '../common.t.ts';

/** Connect the count to its history panel under either disclosure owner. */
export type Panel = {
  readonly expanded: boolean;
  readonly controls: string;
  readonly onToggle: () => void;
};

export type ItemsProps<E extends t.EventWithKind> = Pick<
  t.EventsView.ValueProps<E>,
  'items' | 'renderItem'
>;
