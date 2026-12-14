import { Color, css, D, Is, Num, type t, useStylesheetRule } from './common.ts';

const spin = 'sys-ring-spinner-spin';
const pulse = 'sys-ring-spinner-pulse';
const ringSelector = `[data-component="${D.displayName}"]`;
const arcSelector = `${ringSelector} > [data-part="arc"]`;
const pulseSelector = `${ringSelector}[data-mode="pulse"] > [data-part="track"]`;
const motion = { context: '@media (prefers-reduced-motion: no-preference)' };

export const RingSpinner: t.FC<t.RingSpinner.Props> = (props) => {
  const { arc, arcColor, trackColor, theme, style } = props;
  const mode = props.mode ?? (arc === false ? 'ring' : D.mode);
  const diameter = Num.positiveOr(props.diameter, D.geometry.diameter);
  const center = diameter / 2;
  // Scale stroke weight more slowly than the diameter to keep large rings open.
  const optical = D.geometry.thickness * Math.sqrt(diameter / D.geometry.diameter);
  const thickness = Math.min(Num.positiveOr(props.thickness, optical), center);
  const circle = { cx: center, cy: center, r: center - thickness / 2, strokeWidth: thickness };
  const color = Is.nil(theme) ? undefined : Color.theme(theme).fg;
  const base = css({ color, flexShrink: 0, verticalAlign: 'middle' });

  useStylesheetRule('to', { transform: 'rotate(360deg)' }, { context: `@keyframes ${spin}` });
  useStylesheetRule(arcSelector, {
    transformOrigin: 'center',
    animation: `${spin} ${D.period}ms linear infinite`,
  }, motion);
  // The track's unanimated opacity supplies both bright endpoints.
  useStylesheetRule('50%', { strokeOpacity: 0.45 }, { context: `@keyframes ${pulse}` });
  useStylesheetRule(pulseSelector, { animation: `${pulse} 1600ms ease-in-out infinite` }, motion);

  return (
    <svg
      aria-hidden='true'
      focusable='false'
      data-component={D.displayName}
      data-mode={mode}
      className={css(base, style).class}
      width={diameter}
      height={diameter}
      viewBox={`0 0 ${diameter} ${diameter}`}
      fill='none'
    >
      <circle
        {...circle}
        data-part='track'
        stroke={trackColor ?? 'currentColor'}
        strokeOpacity={mode === 'pulse' ? 1 : Is.nil(trackColor) ? D.trackOpacity : undefined}
      />
      {mode === 'spin' && (
        <circle
          {...circle}
          data-part='arc'
          stroke={arcColor ?? 'currentColor'}
          pathLength={100}
          strokeDasharray={`${D.arcPercent} ${100 - D.arcPercent}`}
          strokeLinecap='round'
        />
      )}
    </svg>
  );
};
