import { describe, expect, it, type t } from '../../../-test.ts';
import { toProjectionAnimation } from '../u/u.animation.ts';

const items: t.KeyValue.Item[] = [
  { id: 'a', k: 'alpha' },
  { id: 'b', k: 'bravo' },
];

describe('KeyValue.u.animation', () => {
  it('keeps projection animation opt-in', () => {
    expect(toProjectionAnimation(undefined, items)).to.eql(undefined);
    expect(toProjectionAnimation(false, items)).to.eql(undefined);
    expect(toProjectionAnimation({ enabled: false, projection: true }, items)).to.eql(undefined);
    expect(toProjectionAnimation({ projection: false }, items)).to.eql(undefined);
  });

  it('resolves default direct-child projection animation', () => {
    const res = toProjectionAnimation(true, items);
    expect(res?.transition).to.eql({ duration: 180, easing: 'ease-out' });
  });

  it('normalizes custom projection transition options', () => {
    const res = toProjectionAnimation(
      { projection: { duration: 250 as t.Msecs, ease: 'linear' } },
      items,
    );
    expect(res?.transition).to.eql({ duration: 250, easing: 'linear' });
  });

  it('clamps negative projection durations to zero', () => {
    const res = toProjectionAnimation({ projection: { duration: -10 as t.Msecs } }, items);
    expect(res?.transition.duration).to.eql(0);
    expect(res?.transition.easing).to.eql('ease-out');
  });

  it('requires stable root direct-child identity', () => {
    const missing: t.KeyValue.Item[] = [{ id: 'a', k: 'alpha' }, { k: 'missing id' }];
    const blank: t.KeyValue.Item[] = [{ id: 'a', k: 'alpha' }, { id: ' ', k: 'blank id' }];
    const duplicate: t.KeyValue.Item[] = [
      { id: 'a', k: 'alpha' },
      { id: 'a', k: 'duplicate id' },
    ];
    expect(toProjectionAnimation(true, missing)).to.eql(undefined);
    expect(toProjectionAnimation(true, blank)).to.eql(undefined);
    expect(toProjectionAnimation(true, duplicate)).to.eql(undefined);
  });

  it('does not require nested group member identity for parent-level projection', () => {
    const grouped: t.KeyValue.Item[] = [
      { id: 'group:status', kind: 'group', items: [{ k: 'nested row without id' }] },
      { id: 'events', k: 'events' },
    ];
    expect(toProjectionAnimation(true, grouped)?.order).to.eql(['group:status', 'events']);
  });
});
