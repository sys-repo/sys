import type { FC } from 'react';
import { css, type t } from '../common.ts';
import { DebugPanelBodyRow as Row } from './ui.Panel.Body.Row.tsx';

export type DebugPanelBodyProps = {
  instance: t.DevInstance;
  current?: t.DevInfo;
  style?: t.CssInput;
};

export const DebugPanelBody: FC<DebugPanelBodyProps> = (props) => {
  const { instance, current } = props;
  const renderers = current?.render?.props?.debug.body.renderers ?? [];

  const styles = {
    base: css({
      position: 'relative',
      display: 'grid',
      alignContent: 'start',
    }),
  };

  const elements = renderers.filter(Boolean).map((renderer) => {
    return (
      <Row
        //
        key={renderer.id}
        instance={instance}
        renderer={renderer}
      />
    );
  });

  return <div className={css(styles.base, props.style).class}>{elements}</div>;
};
