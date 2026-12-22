import { describe, expect, it, type t } from '../../../-test.ts';
import {
  sameIds,
  toAdjacentReorderChange,
  toReorderChange,
  toReorderedItems,
  toReorderModel,
} from '../u/u.reorder.ts';

describe('KeyValue.u.reorder', () => {
  it('resolves stable item ids from item.id', () => {
    const items: t.KeyValue.Item[] = [
      { id: 'a', k: 'alpha' },
      { id: 'b', k: 'bravo' },
    ];

    const model = toReorderModel(items);
    expect(model?.ids).to.eql(['a', 'b']);
    expect(model?.items).to.equal(items);
    expect(model?.byId.get('a')).to.equal(items[0]);
    expect(model?.byId.get('b')).to.equal(items[1]);
  });

  it('keeps custom reorder IDs with items when their positions change', () => {
    const alpha: t.KeyValue.Item = { k: 'alpha' };
    const bravo: t.KeyValue.Item = { k: 'bravo' };
    const ids = new Map<t.KeyValue.Item, string>([[alpha, 'item:a'], [bravo, 'item:b']]);
    const reorder: t.KeyValue.Reorder = { getItemId: (item) => ids.get(item) };

    expect(toReorderModel([alpha, bravo], reorder)?.ids).to.eql(['item:a', 'item:b']);
    expect(toReorderModel([bravo, alpha], reorder)?.ids).to.eql(['item:b', 'item:a']);
  });

  it('prefers getItemId over item.id when both are supplied', () => {
    const items: t.KeyValue.Item[] = [{ id: 'a', k: 'alpha' }, { id: 'b', k: 'bravo' }];

    const model = toReorderModel(items, { getItemId: (item) => `caller:${item.id}` });

    expect(model?.ids).to.eql(['caller:a', 'caller:b']);
  });

  it('returns undefined for missing, blank, or duplicate ids', () => {
    const missing: t.KeyValue.Item[] = [{ id: 'a', k: 'alpha' }, { k: 'bravo' }];
    const blank: t.KeyValue.Item[] = [{ id: 'a', k: 'alpha' }, { id: ' ', k: 'blank' }];
    const duplicate: t.KeyValue.Item[] = [
      { id: 'a', k: 'alpha' },
      { id: 'a', k: 'bravo' },
    ];

    expect(toReorderModel(missing)).to.eql(undefined);
    expect(toReorderModel(blank)).to.eql(undefined);
    expect(toReorderModel(duplicate)).to.eql(undefined);
  });

  it('maps reordered ids back to a fresh item array', () => {
    const items: t.KeyValue.Item[] = [
      { id: 'a', k: 'alpha' },
      { id: 'b', k: 'bravo' },
      { id: 'c', k: 'charlie' },
    ];
    const model = toReorderModel(items)!;

    const next = toReorderedItems(['c', 'a', 'b'], model.byId);
    expect(next).to.eql([items[2], items[0], items[1]]);
    expect(next).not.to.equal(items);
  });

  it('treats recursive groups as atomic direct children', () => {
    const group: t.KeyValue.Item.Group = {
      id: 'group:status',
      kind: 'group',
      items: [
        { id: 'status', k: 'status' },
        { id: 'status:title', k: 'title status' },
      ],
    };
    const items: t.KeyValue.Item[] = [group, { id: 'events', k: 'events' }];

    const model = toReorderModel(items)!;
    const next = toReorderedItems(['events', 'group:status'], model.byId);

    expect(model.ids).to.eql(['group:status', 'events']);
    expect(model.byId.has('status')).to.eql(false);
    expect(model.byId.has('status:title')).to.eql(false);
    expect(toReorderedItems(['status', 'events'], model.byId)).to.eql(undefined);
    expect(next).to.eql([items[1], group]);
    expect(next?.[1]).to.equal(group);
  });

  it('ignores nested identity collisions while rejecting direct-child collisions', () => {
    const nestedCollision: t.KeyValue.Item[] = [
      {
        id: 'group:status',
        kind: 'group',
        items: [{ id: 'events', k: 'nested duplicate of parent sibling' }],
      },
      { id: 'events', k: 'events' },
    ];
    const directCollision: t.KeyValue.Item[] = [
      { id: 'events', k: 'events' },
      { id: 'events', k: 'duplicate direct sibling' },
    ];

    expect(toReorderModel(nestedCollision)?.ids).to.eql(['group:status', 'events']);
    expect(toReorderModel(directCollision)).to.eql(undefined);
  });

  it('passes only direct children to getItemId', () => {
    const seen: string[] = [];
    const items: t.KeyValue.Item[] = [
      {
        id: 'group:status',
        kind: 'group',
        items: [{ id: 'status', k: 'status' }],
      },
      { id: 'events', k: 'events' },
    ];

    const model = toReorderModel(items, {
      getItemId: (item) => {
        seen.push(item.id ?? '(missing)');
        return item.id;
      },
    });

    expect(model?.ids).to.eql(['group:status', 'events']);
    expect(seen).to.eql(['group:status', 'events']);
  });

  it('returns undefined when reordered ids are not a valid permutation', () => {
    const items: t.KeyValue.Item[] = [
      { id: 'a', k: 'alpha' },
      { id: 'b', k: 'bravo' },
    ];
    const model = toReorderModel(items)!;

    expect(toReorderedItems(['missing'], model.byId)).to.eql(undefined);
    expect(toReorderedItems(['a'], model.byId)).to.eql(undefined);
    expect(toReorderedItems(['a', 'a'], model.byId)).to.eql(undefined);
  });

  it('classifies repeated reorder ids as unchanged and copies input ids', () => {
    const items: t.KeyValue.Item[] = [
      { id: 'a', k: 'alpha' },
      { id: 'b', k: 'bravo' },
    ];
    const model = toReorderModel(items)!;
    const input = ['a', 'b'];

    const res = toReorderChange({ nextIds: input, previousIds: model.ids, byId: model.byId });

    expect(res?.changed).to.eql(false);
    expect(res?.next).to.eql(items);
    expect(res?.ids).to.eql(['a', 'b']);
    expect(res?.ids).not.to.equal(input);

    input.reverse();
    expect(res?.ids).to.eql(['a', 'b']);
  });

  it('classifies return-to-original ids as changed against previous local ids', () => {
    const items: t.KeyValue.Item[] = [
      { id: 'a', k: 'alpha' },
      { id: 'b', k: 'bravo' },
    ];
    const model = toReorderModel(items)!;

    const res = toReorderChange({
      nextIds: ['a', 'b'],
      previousIds: ['b', 'a'],
      byId: model.byId,
    });

    expect(res?.changed).to.eql(true);
    expect(res?.ids).to.eql(['a', 'b']);
    expect(res?.next).to.eql(items);
  });

  it('returns undefined for invalid reorder change permutations', () => {
    const items: t.KeyValue.Item[] = [
      { id: 'a', k: 'alpha' },
      { id: 'b', k: 'bravo' },
    ];
    const { ids: previousIds, byId } = toReorderModel(items)!;

    expect(toReorderChange({ nextIds: ['missing'], previousIds, byId })).to.eql(undefined);
    expect(toReorderChange({ nextIds: ['a'], previousIds, byId })).to.eql(undefined);
    expect(toReorderChange({ nextIds: ['a', 'a'], previousIds, byId })).to.eql(undefined);
  });

  describe('toAdjacentReorderChange', () => {
    it('moves one physical position across a divider with only a reorder ID', () => {
      const row: t.KeyValue.Item.Row = { id: 'a', k: 'alpha', divider: 'bottom' };
      const rule: t.KeyValue.Item.Hr = { kind: 'hr' };
      const tail: t.KeyValue.Item.Row = { id: 'b', k: 'bravo' };
      const items = [row, rule, tail];
      const reorder: t.KeyValue.Reorder = {
        getItemId: (item) => (item.kind === 'hr' ? 'rule' : `reorder:${item.id}`),
      };
      const model = toReorderModel(items, reorder)!;

      const down = toAdjacentReorderChange(model, row, 1)!;
      expect(down.changed).to.eql(true);
      expect(down.ids).to.eql(['rule', 'reorder:a', 'reorder:b']);
      expect(down.next[0]).to.equal(rule);
      expect(down.next[1]).to.equal(row);
      expect(down.next[2]).to.equal(tail);
      expect(model.ids).to.eql(['reorder:a', 'rule', 'reorder:b']);
      expect(items[0]).to.equal(row);
      expect(items[1]).to.equal(rule);
      expect(items[2]).to.equal(tail);

      const adopted = toReorderModel(down.next, reorder)!;
      const up = toAdjacentReorderChange(adopted, row, -1);
      expect(up?.ids).to.eql(model.ids);
      expect(up?.next[0]).to.equal(row);
    });

    it('moves a group without changing its child references or order', () => {
      const title: t.KeyValue.Item.Title = { id: 'title', kind: 'title', v: 'Status' };
      const row: t.KeyValue.Item.Row = { id: 'child', k: 'nested' };
      const children = [title, row];
      const group: t.KeyValue.Item.Group = { id: 'group', kind: 'group', items: children };
      const spacer: t.KeyValue.Item.Spacer = { id: 'space', kind: 'spacer' };
      const model = toReorderModel([spacer, group])!;

      expect(toAdjacentReorderChange(model, row, -1)).to.eql(undefined);
      expect(toAdjacentReorderChange(model, { ...group }, -1)).to.eql(undefined);
      const change = toAdjacentReorderChange(model, group, -1);
      expect(change?.ids).to.eql(['group', 'space']);
      expect(change?.next[0]).to.equal(group);
      expect(group.items).to.equal(children);
      expect(group.items).to.have.length(2);
      expect(group.items[0]).to.equal(title);
      expect(group.items[1]).to.equal(row);
    });

    it('does not wrap at either edge', () => {
      const first: t.KeyValue.Item = { id: 'first', k: 'first' };
      const last: t.KeyValue.Item = { id: 'last', k: 'last' };
      const model = toReorderModel([first, last])!;

      expect(toAdjacentReorderChange(model, first, -1)).to.eql(undefined);
      expect(toAdjacentReorderChange(model, last, 1)).to.eql(undefined);
    });

    it('does not guess which occurrence a shared item reference identifies', () => {
      const row: t.KeyValue.Item = { k: 'shared' };
      const model = toReorderModel([row, row], { getItemId: (_, index) => `id:${index}` })!;
      expect(toAdjacentReorderChange(model, row, 1)).to.eql(undefined);
    });
  });

  it('detects identical reorder id lists', () => {
    expect(sameIds(['a', 'b'], ['a', 'b'])).to.eql(true);
    expect(sameIds(['a', 'b'], ['b', 'a'])).to.eql(false);
    expect(sameIds(['a'], ['a', 'b'])).to.eql(false);
  });
});
