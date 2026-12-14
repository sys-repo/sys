import { Fragment } from 'react';
import { Color, css, Dev, type t } from './common.ts';
import { Anchor } from '../mod.ts';
import { exampleStyles } from './-u.exampleStyles.ts';

type Props = Pick<t.Anchor.Props, 'theme' | 'enabled'>;
type Kind = 'plain' | 'arrow-only' | 'resource-plus-arrow';

/** Bounded visual/keyboard/AT specimens, not a claim of browser or accessibility proof. */
export const LinkExamples: t.FC<Props> = (props) => {
  const theme = Color.theme(props.theme);
  const native = { theme: theme.name, enabled: props.enabled, href: 'https://example.com' };
  const label = (
    <>
      <strong>Example</strong> website
    </>
  );
  const longLabel = <>{label} with a longer descriptive label</>;
  const overflowLabel = <>{label} documentationAndImplementationDetails</>;
  const styles = {
    ...exampleStyles(),
    base: css({ width: 480, color: theme.fg, display: 'grid', fontSize: 14 }),
    prose: css({ margin: 0 }),
  };

  function link(kind: Kind) {
    if (kind === 'plain') return <Anchor.UI {...native}>{label}</Anchor.UI>;
    return (
      <Anchor.Link
        {...native}
        resource={kind === 'resource-plus-arrow' ? 'web' : undefined}
        openIn={kind === 'resource-plus-arrow' ? 'new-tab' : 'self'}
      >
        {label}
      </Anchor.Link>
    );
  }

  return (
    <div className={styles.base.class}>
      {(['plain', 'arrow-only', 'resource-plus-arrow'] as const).map((kind, index) => {
        return (
          <Fragment key={kind}>
            {index > 0 && <Dev.Divider theme={theme.name} />}
            <section
              aria-label={`${kind} / standalone`}
              className={styles.example.class}
            >
              <Dev.Caption>{`${kind} / standalone`}</Dev.Caption>
              <div>{link(kind)}</div>
            </section>

            <Dev.Divider theme={theme.name} />

            <section aria-label={`${kind} / prose`} className={styles.example.class}>
              <Dev.Caption>{`${kind} / prose`}</Dev.Caption>
              <p className={styles.prose.class}>See the {link(kind)} for more information.</p>
            </section>
          </Fragment>
        );
      })}

      <Dev.Divider theme={theme.name} />

      <section aria-label='Wrapping' className={styles.example.class}>
        <Dev.Caption>Rich label / constrained wrapping</Dev.Caption>
        <p className={css(styles.prose, { maxWidth: 240 }).class}>
          See the <Anchor.Link {...native} resource='web'>{longLabel}</Anchor.Link>{' '}
          for more information.
        </p>
      </section>

      <Dev.Divider theme={theme.name} />

      <section aria-label='RTL and host size' className={styles.example.class}>
        <Dev.Caption>RTL container / 12px host / logical marker positions</Dev.Caption>
        <p dir='rtl' className={css(styles.prose, { fontSize: 12, maxWidth: 180 }).class}>
          See the <Anchor.Link {...native} resource='web'>{label}</Anchor.Link>{' '}
          for more information.
        </p>
      </section>

      <Dev.Divider theme={theme.name} />

      <section aria-label='Opening help' className={styles.example.class}>
        <Dev.Caption>New-context description / localized / explicit title clear</Dev.Caption>
        <div>
          <Anchor.Link
            {...native}
            openIn='new-tab'
            openHint='Ouvre un nouvel onglet ou une fenêtre'
          >
            Localized opening help
          </Anchor.Link>
          {' · '}
          <Anchor.Link {...native} openIn='new-tab' title=''>
            No hover title; description retained
          </Anchor.Link>
        </div>
      </section>

      <Dev.Divider theme={theme.name} />

      <section aria-label='Unavailable references' className={styles.example.class}>
        <Dev.Caption>Disabled resource / missing destination</Dev.Caption>
        <div>
          <Anchor.Link {...native} resource='web' openIn='new-tab' enabled={false}>
            Unavailable
          </Anchor.Link>
          {' · '}
          <Anchor.Link resource='web' openIn='new-tab'>
            <em>Missing destination</em>
          </Anchor.Link>
        </div>
      </section>

      <Dev.Divider theme={theme.name} />

      <section aria-label='Caller focus' className={styles.example.class}>
        <Dev.Caption>Caller focus clear</Dev.Caption>
        <div>
          <Anchor.Link {...native} style={{ ':focus-visible': undefined }}>
            Caller owns focus
          </Anchor.Link>
        </div>
      </section>

      <Dev.Divider theme={theme.name} />

      <section aria-label='Clipping' className={styles.example.class}>
        <Dev.Caption>Default link / host clipping / 180px</Dev.Caption>
        <div className={css({ width: 180, overflow: 'hidden', whiteSpace: 'nowrap' }).class}>
          <Anchor.Link {...native} resource='web'>{overflowLabel}</Anchor.Link>
        </div>
      </section>

      <Dev.Divider theme={theme.name} />

      <section aria-label='Ellipsis' className={styles.example.class}>
        <Dev.Caption>Link ellipsis / 180px</Dev.Caption>
        <div>
          <Anchor.Link
            {...native}
            resource='web'
            truncate
            style={{ width: 180 }}
          >
            {overflowLabel}
          </Anchor.Link>
        </div>
      </section>
    </div>
  );
};
