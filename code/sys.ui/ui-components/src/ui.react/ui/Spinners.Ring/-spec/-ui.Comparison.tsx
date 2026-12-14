import { RingSpinner } from '../mod.ts';
import { Color, css, D, Dev, type t } from './common.ts';

const samples = {
  ring: { label: 'subdued foreground', paint: {} },
  spin: { label: 'yellow arc', paint: { arcColor: Color.YELLOW } },
  pulse: { label: 'yellow track', paint: { trackColor: Color.YELLOW } },
} as const;

/** Compare diameter, stroke thickness and paint without changing the subject. */
export function Comparison({ mode = D.mode, theme }: Pick<t.RingSampleProps, 'mode' | 'theme'>) {
  const colors = Color.theme(theme);
  const sample = samples[mode];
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
          <RingSpinner.UI diameter={12} mode={mode} theme={colors.name} />
          <RingSpinner.UI mode={mode} theme={colors.name} />
          <RingSpinner.UI diameter={82} mode={mode} theme={colors.name} />
        </div>
      </section>

      <Dev.Divider theme={colors.name} />

      <section aria-label='Stroke thickness' className={styles.section.class}>
        <Dev.Caption>Stroke thickness · 1, 3, 5px</Dev.Caption>
        <div className={styles.row.class}>
          {[1, 3, 5].map((thickness) => (
            <RingSpinner.UI key={thickness} thickness={thickness} mode={mode} theme={colors.name} />
          ))}
        </div>
      </section>

      <Dev.Divider theme={colors.name} />

      <section aria-label='Paint on a custom surface' className={styles.section.class}>
        <Dev.Caption>Paint · inherited cyan / magenta / {sample.label}</Dev.Caption>
        <div className={styles.surface(colors).class}>
          <RingSpinner.UI diameter={40} mode={mode} />
          <RingSpinner.UI
            diameter={40}
            mode={mode}
            arcColor={Color.MAGENTA}
            trackColor={Color.MAGENTA}
          />
          <RingSpinner.UI mode={mode} theme={colors.name} diameter={40} {...sample.paint} />
        </div>
      </section>
    </div>
  );
}

export function CustomPaint(props: t.RingSampleProps) {
  const colors = Color.theme(props.theme);
  const { paint } = samples[props.mode ?? D.mode];
  return (
    <div className={styles.surface(colors).class}>
      <RingSpinner.UI {...props} theme={colors.name} {...paint} />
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
