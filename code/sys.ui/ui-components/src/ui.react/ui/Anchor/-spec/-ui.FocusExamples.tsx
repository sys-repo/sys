import { KeyValue } from '../../KeyValue/mod.ts';
import { Color, css, Dev, Style, type t } from './common.ts';
import { A, Anchor } from '../mod.ts';
import { exampleStyles } from './-u.exampleStyles.ts';

type Props = Pick<t.Anchor.Props, 'theme' | 'enabled'>;

/** Browser specimens for focus styling and native activation. */
export function FocusExamples(props: Props) {
  const theme = Color.theme(props.theme);
  const link = { theme: theme.name, enabled: props.enabled, href: '#anchor-focus-target' };
  const styles = {
    ...exampleStyles(),
    base: css({ display: 'grid', width: 360, color: theme.fg }),
    paragraph: css({ margin: 0, width: 220 }),
    clipped: css({ width: 220, overflow: 'hidden', whiteSpace: 'nowrap' }),
  };
  Style.Dom.stylesheet().rule('from', { textShadow: '0 0 6px currentColor' }, {
    context: '@keyframes sys-anchor-spec-hover',
  });

  return (
    <div className={styles.base.class}>
      <div className={css(styles.label, { marginBottom: 14 }).class}>
        Tab / Shift+Tab. Check settled focus, zoom, reduced motion and forced colours.
      </div>
      <section id='anchor-focus-target' className={styles.example.class}>
        <div className={styles.label.class}>Shared keyboard focus outline</div>
        <div className={css({ display: 'flex', flexWrap: 'wrap', columnGap: 16, rowGap: 4 }).class}>
          <div>
            Navigation: <Anchor.Link {...link}>Anchor.Link</Anchor.Link>
          </div>
          <div>
            Action:{' '}
            <Anchor.Button theme={theme.name} enabled={props.enabled} onClick={() => {}}>
              Anchor.Button
            </Anchor.Button>
          </div>
        </div>
      </section>

      <Dev.Divider theme={theme.name} />

      <section className={styles.example.class}>
        <div className={styles.label.class}>inline · multiline</div>
        <p className={styles.paragraph.class}>
          Before <A {...link}>a longer link that wraps naturally across several lines</A> after.
        </p>
      </section>

      <Dev.Divider theme={theme.name} />

      <section className={styles.example.class}>
        <div className={styles.label.class}>clipped host · no layout compensation</div>
        <div className={styles.clipped.class}>
          <A {...link}>A long link inside an overflow-hidden host</A>
        </div>
      </section>

      <Dev.Divider theme={theme.name} />

      <section className={styles.example.class}>
        <div className={styles.label.class}>KeyValue · truncation on · short and long links</div>
        <KeyValue.UI
          theme={theme.name}
          enabled={props.enabled}
          truncate
          layout={{ kind: 'table' }}
          style={{ width: 220 }}
          items={[
            { k: 'Short', v: 'Example link', href: { href: link.href, open: 'inline' } },
            {
              k: 'Long',
              v: 'A longer label truncated inside the actual KeyValue cell',
              href: { href: link.href, open: 'inline' },
            },
          ]}
        />
      </section>

      <Dev.Divider theme={theme.name} />

      <section className={styles.example.class}>
        <div className={styles.label.class}>caller focus · complete replacement</div>
        <div>
          <A
            {...link}
            style={{
              ':focus-visible': { outline: '2px dashed currentColor', outlineOffset: '0px' },
            }}
          >
            Custom outline
          </A>
        </div>
      </section>

      <Dev.Divider theme={theme.name} />

      <section className={styles.example.class}>
        <div className={styles.label.class}>caller hover animation · hover while tabbing here</div>
        <div>
          <A
            {...link}
            style={{
              ':hover': { animation: 'sys-anchor-spec-hover 1s ease-in-out infinite alternate' },
            }}
          >
            Caller-owned text glow
          </A>
        </div>
      </section>

      <Dev.Divider theme={theme.name} />

      <section className={styles.example.class}>
        <div className={styles.label.class}>native links · Enter / modifier / middle click</div>
        <div>
          <Anchor.Link {...link} href='https://example.com' openIn='new-tab'>
            New tab
          </Anchor.Link>
          {' · '}
          <A {...link} href='/dist.json' download>Download</A>
          {' · '}
          <A {...link} enabled={false}>Disabled</A>
          {' · '}
          <A href=''>No href</A>
        </div>
      </section>
    </div>
  );
}
