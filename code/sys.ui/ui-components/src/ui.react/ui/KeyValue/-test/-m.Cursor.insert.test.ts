import { describe, expect, it, type t } from '../../../-test.ts';
import { Cursor } from '../m.Cursor/mod.ts';

const divider: t.KeyValue.Item.Hr = { id: 'cut', kind: 'hr' };
const child = { id: 'child', k: 'Child' };
const sibling = { id: 'sibling', k: 'Sibling' };
const group: t.KeyValue.Item.Group = { id: 'group', kind: 'group', items: [child, sibling] };
const first = { id: 'first', k: 'First' };
const tail = { id: 'tail', k: 'Tail' };

describe('KeyValue.Cursor insertion', () => {
  it('root rows and whole groups each occupy one insertion position', () => {
    const items = [first, group, tail];
    const insert = (id: string) =>
      Cursor.insertAfter({ items, current: Cursor.target([id]), createItem: divider });
    expect(insert('first')?.next).to.eql([first, divider, group, tail]);
    const change = insert('group');
    expect(change?.scope).to.eql([]);
    expect(change?.index).to.equal(2);
    expect(change?.next).to.eql([first, group, divider, tail]);
  });

  it('inserts at the nested factory position → preserves surrounding root siblings', () => {
    const items = [first, group, tail];
    const current = Cursor.target(['group', 'child']);
    const change = Cursor.insertAfter({
      items,
      current,
      createItem(e) {
        expect(e.items).to.equal(items);
        expect(e.siblings).to.equal(group.items);
        expect(e.current).to.eql(current);
        expect(e.scope).to.eql(['group']);
        expect(e.index).to.equal(1);
        expect(e.after).to.equal(child);
        return divider;
      },
    });
    expect(change?.previous).to.equal(items);
    expect(change?.current).to.eql(current);
    expect(change?.scope).to.eql(['group']);
    expect(change?.index).to.equal(1);
    expect(change?.item).to.equal(divider);
    expect(change?.next).to.eql([first, { ...group, items: [child, divider, sibling] }, tail]);
    expect(group.items).to.eql([child, sibling]);
  });

  it('a factory can decline insertion after a root row', () => {
    const items = [tail];
    const current = Cursor.target(['tail']);
    let calls = 0;
    const change = Cursor.insertAfter({
      items,
      current,
      createItem(e) {
        calls++;
        expect(e.after).to.equal(tail);
        return undefined;
      },
    });
    expect(calls).to.equal(1);
    expect(change).to.be.undefined;
  });

  it('an absent, stale, missing or ambiguous target never reaches the factory', () => {
    const items = [tail, child, { ...child }];
    const stale = { path: ['tail'], part: 'value' };
    const createItem = () => expect.fail('Unexpected insertion request');
    const targets = [undefined, stale, Cursor.target(['missing']), Cursor.target(['child'])];
    for (const current of targets) {
      expect(Cursor.insertAfter({ items, current, createItem }), current?.path[0]).to.be.undefined;
    }
  });
});
