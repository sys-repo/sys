import { css, Is, type t } from '../common.ts';

/** A specimen section title with optional detail at the inline end. */
export const DevTitle: t.FC<t.Dev.DebugPanel.Title.Props> = ({ children, detail, style }) => {
  const hasDetail = !Is.nil(detail) && !Is.bool(detail);
  const base = css({
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    columnGap: 8,
    fontWeight: 'bold',
    marginBottom: 4,
  }, style);
  return (
    <div className={base.class}>
      <div>{children}</div>
      {hasDetail && <div>{detail}</div>}
    </div>
  );
};
