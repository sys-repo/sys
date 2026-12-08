import { Color, css, D, Is, Num, type t, useStylesheetRule } from './common.ts';

const spin = 'sys-ring-spinner-spin';
const arcSelector = `[data-component="${D.displayName}"] > [data-part="arc"]`;

export const RingSpinner: t.FC<t.RingSpinner.Props> = (props) => {
  const { arc = D.arc, arcColor, trackColor, theme, style } = props;
  const diameter = positive(props.diameter, D.geometry.diameter);
  const center = diameter / 2;
  // Scale stroke weight more slowly than the diameter to keep large rings open.
  const optical = D.geometry.thickness * Math.sqrt(diameter / D.geometry.diameter);
  const thickness = Math.min(positive(props.thickness, optical), center);
  const circle = { cx: center, cy: center, r: center - thickness / 2, strokeWidth: thickness };
  const color = Is.nil(theme) ? undefined : Color.theme(theme).fg;
  const base = css({ color, flexShrink: 0, verticalAlign: 'middle' });

  useStylesheetRule('to', { transform: 'rotate(360deg)' }, { context: `@keyframes ${spin}` });
  useStylesheetRule(arcSelector, {
    transformOrigin: 'center',
    animation: `${spin} ${D.period}ms linear infinite`,
  }, { context: '@media (prefers-reduced-motion: no-preference)' });

  return (
    <svg
      aria-hidden='true'
      focusable='false'
      data-component={D.displayName}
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
        strokeOpacity={Is.nil(trackColor) ? D.trackOpacity : undefined}
      />
      {arc && (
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

/**
 * Helpers:
 */
function positive(value: t.Pixels | undefined, fallback: t.Pixels): t.Pixels {
  return Num.Is.finite(value) && value > 0 ? value : fallback;
}
