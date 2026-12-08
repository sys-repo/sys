import { describe, expect, it } from '../../-test.ts';
import { Num } from '../mod.ts';

describe('Num.positiveOr', () => {
  it('preserves finite positive numbers, including fractions', () => {
    expect(Num.positiveOr(22, 0)).to.eql(22);
    expect(Num.positiveOr(0.5, 22)).to.eql(0.5);
  });

  it('returns the supplied fallback unchanged for other inputs', () => {
    const invalid = [undefined, null, '3', 0, -0, -3, NaN, Infinity, -Infinity];
    for (const value of invalid) {
      expect(Num.positiveOr(value, 22)).to.eql(22);
    }
    expect(Num.positiveOr(undefined, 0)).to.eql(0);
    expect(Num.positiveOr(undefined, -1)).to.eql(-1);
  });
});
