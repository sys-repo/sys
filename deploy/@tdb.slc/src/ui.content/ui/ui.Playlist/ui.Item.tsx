import React from 'react';
import { Bullet, Button, Color, css, D, type t } from './common.ts';

export type ItemProps = {
  index: t.Index;
  selected?: boolean;
  filled?: boolean;
  media: t.VideoMediaContent;
  theme?: t.CommonTheme;
  style?: t.CssInput;
  onClick?: t.PlaylistProps['onChildSelect'];
};

/**
 * Component:
 */
export const Item: React.FC<ItemProps> = (props) => {
  const { media, index, theme, selected = false, filled = false } = props;
  const label = media.title ?? 'Untitled';
  const fill = selected
    ? Color.BLUE
    : filled
    ? Color.alpha(Color.theme(theme).fg, 0.16)
    : undefined;

  /**
   * Render:
   */
  const styles = {
    base: css({
      display: 'grid',
      gridTemplateColumns: 'auto 1fr',
      alignItems: 'center',
      columnGap: 12,
    }),
  };

  return (
    <div className={css(styles.base, props.style).class}>
      <Bullet.UI theme={theme} dot={{ diameter: D.bulletSize, fill }} />
      <Button onClick={() => props.onClick?.({ item: media, index })}>
        <div>{label}</div>
      </Button>
    </div>
  );
};
