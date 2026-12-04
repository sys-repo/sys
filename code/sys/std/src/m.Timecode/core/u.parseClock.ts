import { Is, type t } from '../common.ts';

const CLOCK = /^(?:(\d{1,2}):)?([0-5]?\d):([0-5]?\d)(?:\.(\d{1,3}))?$/;

export const parseClock: t.Timecode.Lib['parseClock'] = (input) => {
  const match = CLOCK.exec(input.trim());
  if (Is.nil(match)) return undefined;
  const [, hours = '0', minutes, seconds, fraction = ''] = match;
  const millis = Number(fraction.padEnd(3, '0'));
  return Number(hours) * 3_600_000 + Number(minutes) * 60_000 + Number(seconds) * 1_000 + millis;
};
