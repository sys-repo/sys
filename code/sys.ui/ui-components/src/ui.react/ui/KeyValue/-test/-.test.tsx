import { describe, expect, it } from '../../../-test.ts';
import { SAMPLE, type SampleKind } from '../-spec/-samples.tsx';
import { toReorderModel } from '../u/u.reorder.ts';

describe('KeyValue', () => {
  describe('spec samples', () => {
    it('single-table presets → nonempty, repeatable reorder IDs', () => {
      const samples: SampleKind[] = [
        'simple',
        'comprehensive',
        'action-buttons',
        'opacity',
        'links',
        'recursive',
        'reorder',
      ];

      samples.forEach((sample) => {
        const ids = () => toReorderModel(SAMPLE.items(sample) ?? [])?.ids;
        const first = ids();
        expect(first, sample).to.be.an('array').that.is.not.empty;
        expect(ids(), sample).to.eql(first);
      });
    });
  });
});
