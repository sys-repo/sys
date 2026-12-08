import { RingSpinner } from '../mod.ts';
import { Color, css, Dev, type t } from './common.ts';

/** Compare diameter, stroke thickness and paint without changing the subject. */
export function Comparison({ arc, theme }: Pick<t.RingSampleProps, 'arc' | 'theme'>) {
  const colors = Color.theme(theme);
  const base = css({
    color: colors.fg,
    width: 360,
    maxWidth: '100%',
    boxSizing: 'border-box',
    display: 'grid',
  });
  return (
    <div className={base.class}>
      <section aria-label='Standalone' className={styles.section.class}>
        <Dev.Caption>Standalone · {colors.name}</Dev.Caption>
        <div className={styles.row.class}>
          <RingSpinner.UI diameter={12} arc={arc} theme={theme} />
          <RingSpinner.UI arc={arc} theme={theme} />
          <RingSpinner.UI diameter={82} arc={arc} theme={theme} />
        </div>
      </section>

      <Dev.Divider theme={colors.name} />

      <section aria-label='Stroke thickness' className={styles.section.class}>
        <Dev.Caption>Stroke thickness · 1, 3, 5px</Dev.Caption>
        <div className={styles.row.class}>
          {[1, 3, 5].map((thickness) => (
            <RingSpinner.UI key={thickness} thickness={thickness} arc={arc} theme={theme} />
          ))}
        </div>
      </section>

      <Dev.Divider theme={colors.name} />

      <section aria-label='Paint on a custom surface' className={styles.section.class}>
        <Dev.Caption>Paint · inherited cyan / matching magenta / yellow arc</Dev.Caption>
        <div className={styles.surface(colors).class}>
          <RingSpinner.UI diameter={40} arc={arc} />
          <RingSpinner.UI
            diameter={40}
            arc={arc}
            arcColor={Color.MAGENTA}
            trackColor={Color.MAGENTA}
          />
          <PaintSample arc={arc} theme={theme} diameter={40} />
        </div>
      </section>
    </div>
  );
}

function PaintSample(props: t.RingSampleProps) {
  return <RingSpinner.UI {...props} arcColor={Color.YELLOW} />;
}

export function CustomPaint(props: t.RingSampleProps) {
  const colors = Color.theme(props.theme);
  return (
    <div className={styles.surface(colors).class}>
      <PaintSample {...props} theme={colors.name} />
    </div>
  );
}

const styles = {
  section: css({ display: 'grid', gap: '10px' }),
  row: css({ display: 'flex', alignItems: 'center', gap: 16 }),
  surface: (theme: t.Color.Theme) =>
    css({
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-around',
      padding: 8,
      color: Color.CYAN,
      backgroundColor: theme.alpha(0.08).fg,
      borderRadius: 6,
    }),
} as const;
