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
    table: css({ width: 220 }),
  };
  Style.Dom.stylesheet().rule('from', { textShadow: '0 0 6px currentColor' }, {
    context: '@keyframes sys-anchor-spec-hover',
  });

  return (
    <div className={styles.base.class}>
      <Dev.Caption style={{ marginBottom: 14 }}>
        Tab / Shift+Tab. Check settled focus, zoom, reduced motion and forced colours.
      </Dev.Caption>
      <section id='anchor-focus-target' className={styles.example.class}>
        <Dev.Caption>Shared keyboard focus outline</Dev.Caption>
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
        <Dev.Caption>inline · multiline</Dev.Caption>
        <p className={styles.paragraph.class}>
          Before <A {...link}>a longer link that wraps naturally across several lines</A> after.
        </p>
      </section>

      <Dev.Divider theme={theme.name} />

      <section className={styles.example.class}>
        <Dev.Caption>clipped host · no layout compensation</Dev.Caption>
        <div className={styles.clipped.class}>
          <A {...link}>A long link inside an overflow-hidden host</A>
        </div>
      </section>

      <Dev.Divider theme={theme.name} />

      <section className={styles.example.class}>
        <Dev.Caption>KeyValue · truncation on · short and long links</Dev.Caption>
        <div className={styles.table.class}>
          <KeyValue.UI
            theme={theme.name}
            enabled={props.enabled}
            truncate
            layout={{ kind: 'table' }}
            items={[
              { k: 'Short', v: 'Example link', href: { href: link.href, open: 'inline' } },
              {
                k: 'Long',
                v: 'A longer label truncated inside the actual KeyValue cell',
                href: { href: link.href, open: 'inline' },
              },
            ]}
          />
        </div>
      </section>

      <Dev.Divider theme={theme.name} />

      <section className={styles.example.class}>
        <Dev.Caption>caller focus · complete replacement</Dev.Caption>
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
        <Dev.Caption>caller hover animation · hover while tabbing here</Dev.Caption>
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
        <Dev.Caption>native links · Enter / modifier / middle click</Dev.Caption>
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
