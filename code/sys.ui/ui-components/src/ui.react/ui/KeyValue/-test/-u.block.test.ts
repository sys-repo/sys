import { describe, expect, it, type t } from '../../../-test.ts';
import { Cursor } from '../m.Cursor/mod.ts';
import { blockTarget, toBlocks } from '../m.Cursor/u/u.block.ts';

describe('KeyValue.Cursor: block resolution', () => {
  const items: t.KeyValue.Item[] = [
    { id: 'a', k: 'A' },
    { kind: 'hr', id: 'cut' },
    { k: 'No ID' },
    { id: 'b', kind: 'title', v: 'B' },
    { id: 'c', k: 'C' },
  ];
  const cursorItems = Cursor.scope(items).items;

  it('counts physical positions but includes only addressable non-divider targets', () => {
    const blocks = toBlocks(items, cursorItems);
    expect(blocks.map(({ start, end }) => [start, end])).to.eql([[0, 0], [2, 4]]);
    expect(blocks.map(({ targets }) => targets.map((item) => item.id))).to.eql([['a'], ['b', 'c']]);
  });

  it('rejects a current item from outside the supplied scope', () => {
    const [current] = Cursor.scope([{ id: 'outside', k: 'Outside' }]).items;
    expect(blockTarget({ items, cursorItems, current, direction: 1 })).to.be.undefined;
  });
});
