import type React from 'react';
import { useKeyboard } from '../../ui.use/mod.ts';
import { Color, css, Is, Json, pkg, type t } from '../common.ts';

export type MySampleProps = {
  text?: string;
  data?: t.Json;
  throwError?: boolean;
  style?: t.CssInput;
  onClick?: () => void;
};

export const MySample: React.FC<MySampleProps> = (props) => {
  if (props.throwError) {
    throw new Error('MySample: 🐷 Intentional error');
  }

  useKeyboard();

  /**
   * Render:
   */
  const styles = {
    base: css({
      position: 'relative',
      fontFamily: 'sans-serif',
      display: 'grid',
      placeItems: 'center',
      backdropFilter: 'blur(5px)',
    }),
    body: css({
      position: 'relative',
      border: `dashed 1px ${Color.toGrayAlpha(-0.4)}`,
      boxSizing: 'border-box',
      padding: 15,
      minWidth: 300,
      minHeight: 200,
      borderRadius: 8,
    }),
    link: css({ Absolute: [null, 10, 10, null] }),
    data: css({ fontSize: 12 }),
  };

  const elData = !Is.nil(props.data) && (
    <pre className={styles.data.class}>{Json.stringify(props.data, 2)}</pre>
  );

  return (
    <div className={css(styles.base, props.style).class} onClick={props.onClick}>
      <div className={styles.body.class}>
        <div>🐷 {props.text ?? pkg.name}</div>
        {elData}
        <a href='?dev' className={styles.link.class}>
          ?dev
        </a>
      </div>
    </div>
  );
};
