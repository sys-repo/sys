import { css, type t } from '../common.ts';

/**
 * Render a subdued em dash for an explicitly absent value.
 */
export const EmptyValue: t.FC = () => {
  const style = css({ opacity: 0.5 });
  return <span className={style.class}>—</span>;
};
