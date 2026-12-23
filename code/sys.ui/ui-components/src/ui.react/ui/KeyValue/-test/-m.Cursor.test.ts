import { describe, expect, expectTypeOf, it, type t } from '../../../-test.ts';
import { Cursor } from '../m.Cursor/mod.ts';
import { KeyValue } from '../mod.ts';

type Item = t.KeyValue.Item;

const items: Item[] = [
  { id: 'alpha', k: 'alpha' },
  {
    id: 'group:bravo',
    kind: 'group',
    items: [
      { id: 'bravo.one', k: 'bravo.one' },
      {
        id: 'group:bravo.two',
        kind: 'group',
        items: [
          { id: 'bravo.two.a', k: 'bravo.two.a' },
          { id: 'bravo.two.b', k: 'bravo.two.b' },
        ],
      },
    ],
  },
  { id: 'charlie', k: 'charlie' },
];

const target = (...path: t.ObjectPath): t.KeyValue.Cursor.Target => Cursor.target(path);
const alpha = target('alpha');
const bravo = target('group:bravo');
const charlie = target('charlie');
const one = target('group:bravo', 'bravo.one');
const two = target('group:bravo', 'group:bravo.two');

describe('KeyValue.Cursor', () => {
  describe('target identity', () => {
    it('exposes one path per item on the public surface', () => {
      expect(KeyValue.Cursor).to.equal(Cursor);
      expectTypeOf(KeyValue.Cursor).toEqualTypeOf<t.KeyValue.Cursor.Lib>();
      expectTypeOf(one).toEqualTypeOf<{ readonly path: t.ObjectPath }>();
      expectTypeOf(Cursor.target).toEqualTypeOf<(path: t.ObjectPath) => t.KeyValue.Cursor.Target>();
      expect(one).to.eql({ path: ['group:bravo', 'bravo.one'] });
      expect(Cursor.eql(one, target('group:bravo', 'bravo.one'))).to.be.true;
      expect(Cursor.eql(one, target('bravo.one'))).to.be.false;
      expect(Cursor.eql(one, two)).to.be.false;
      expect(Cursor.eql(undefined, undefined)).to.be.false;
      expect(Cursor.eql(alpha, undefined)).to.be.false;
    });

    it('copies ObjectPath inputs at cursor boundaries', () => {
      const path: t.ObjectPath = ['group:bravo'];
      const cursorTarget = Cursor.target(path);
      const model = Cursor.set({}, items, cursorTarget);
      const scope = Cursor.scope(items, path);

      path[0] = 'mutated';
      expect(cursorTarget).to.eql(bravo);
      cursorTarget.path[0] = 'also-mutated';
      expect(model.current).to.eql(bravo);
      expect(scope.path).to.eql(['group:bravo']);
      expect(scope.items[0]?.target).to.eql(one);
    });

    it('rejects a cell argument from an untyped caller rather than returning a row', () => {
      // @ts-expect-error An old JavaScript caller can still supply a second argument.
      expect(() => Cursor.target(['alpha'], 'key')).to.throw(TypeError);
    });

    it('rejects saved cell targets rather than promoting them to rows', () => {
      for (const part of ['key', 'value']) {
        const current = { path: ['alpha'], part };
        const stale = { current };
        const model = { current: bravo };
        expect(Cursor.eql(current, alpha)).to.be.false;
        expect(Cursor.set(model, items, current)).to.equal(model);
        expect(Cursor.next(stale, items)).to.equal(stale);
        expect(Cursor.first(stale, items)).to.equal(stale);
        expect(Cursor.nextBlock(stale, items)).to.equal(stale);
        expect(Cursor.exit(stale)).to.eql({});
      }
    });
  });

  describe('scope resolution', () => {
    it('resolves direct siblings and only enters groups with addressable children', () => {
      const root = Cursor.scope(items);
      expect(root.path).to.eql([]);
      expect(root.items.map((item) => item.id)).to.eql(['alpha', 'group:bravo', 'charlie']);
      expect(root.items.map((item) => item.target)).to.eql([alpha, bravo, charlie]);
      expect(root.items.map((item) => item.enterable)).to.eql([false, true, false]);
      expect(Cursor.scope(items, bravo.path).items.map((item) => item.target)).to.eql([one, two]);
      expect(Cursor.scope(items, two.path).items.map((item) => item.target.path)).to.eql([
        ['group:bravo', 'group:bravo.two', 'bravo.two.a'],
        ['group:bravo', 'group:bravo.two', 'bravo.two.b'],
      ]);
    });

    it('excludes unstable direct-scope identities', () => {
      const scoped: Item[] = [
        { id: 'stable', k: 'stable' },
        { k: 'missing' },
        { id: ' ', k: 'blank' },
        { id: 'duplicate', k: 'duplicate:a' },
        { id: 'duplicate', k: 'duplicate:b' },
        {
          id: 'group:nested',
          kind: 'group',
          items: [
            { id: 'duplicate', k: 'nested duplicate is in another scope' },
            { id: 'nested', k: 'nested' },
          ],
        },
      ];
      const scope = Cursor.scope(scoped);
      const nested = Cursor.scope(scoped, ['group:nested']);
      expect(scope.items.map((item) => item.id)).to.eql(['stable', 'group:nested']);
      expect(nested.items.map((item) => item.id)).to.eql(['duplicate', 'nested']);
    });

    it('does not resolve child scopes through unstable parent identities', () => {
      const scoped: Item[] = [
        { id: 'stable', k: 'stable' },
        { id: 'group:duplicate', kind: 'group', items: [{ id: 'first', k: 'first' }] },
        { id: 'group:duplicate', kind: 'group', items: [{ id: 'second', k: 'second' }] },
        { id: ' ', kind: 'group', items: [{ id: 'blank.child', k: 'blank child' }] },
      ];
      expect(Cursor.scope(scoped).items.map((item) => item.id)).to.eql(['stable']);
      expect(Cursor.scope(scoped, ['group:duplicate']).items).to.eql([]);
      expect(Cursor.scope(scoped, [' ']).items).to.eql([]);
      expect(Cursor.set({}, scoped, target('group:duplicate', 'first')).current).to.be.undefined;
      expect(Cursor.set({}, scoped, target(' ', 'blank.child')).current).to.be.undefined;
    });

    it('sets current only when the target exists', () => {
      const model = Cursor.set({}, items, bravo);
      expect(model.current).to.eql(bravo);
      expect(Cursor.set(model, items, target('missing'))).to.equal(model);
      expect(Cursor.set(model, items, undefined)).to.eql({});
    });
  });

  describe('movement: siblings and edges', () => {
    it('moves within the current scope without wrapping or descending into groups', () => {
      expect(Cursor.next({ current: bravo }, items).current).to.eql(charlie);
      expect(Cursor.previous({ current: bravo }, items).current).to.eql(alpha);
      expect(Cursor.next({ current: charlie }, items).current).to.eql(charlie);
      expect(Cursor.previous({ current: alpha }, items).current).to.eql(alpha);
      expect(Cursor.next({ current: one }, items).current).to.eql(two);
      expect(Cursor.next({ current: two }, items).current).to.eql(two);
    });

    it('visits a divider with its own stable ID', () => {
      const scoped: Item[] = [items[0], { id: 'cut', kind: 'hr' }, items[1]];
      expect(Cursor.next({ current: alpha }, scoped).current).to.eql(target('cut'));
      expect(Cursor.previous({ current: bravo }, scoped).current).to.eql(target('cut'));
    });

    it('starts at the first or last addressable item and keeps edges local', () => {
      expect(Cursor.next({}, items).current).to.eql(alpha);
      expect(Cursor.previous({}, items).current).to.eql(charlie);
      expect(Cursor.first({}, items).current).to.eql(alpha);
      expect(Cursor.last({}, items).current).to.eql(charlie);
      expect(Cursor.first({ current: charlie }, items).current).to.eql(alpha);
      expect(Cursor.last({ current: alpha }, items).current).to.eql(charlie);
      expect(Cursor.first({ current: two }, items).current).to.eql(one);
      expect(Cursor.last({ current: one }, items).current).to.eql(two);
    });

    it('first and last on an empty projection → preserve the remembered cursor', () => {
      const model = { current: alpha };
      expect(Cursor.first(model, [])).to.equal(model);
      expect(Cursor.last(model, [])).to.equal(model);
    });
  });

  describe('movement: blocks', () => {
    it('moves between hr-delimited edges in both directions without wrapping', () => {
      const blockItems: Item[] = [
        { id: 'alpha', k: 'alpha' },
        { kind: 'hr' },
        { id: 'bravo', k: 'bravo' },
        { id: 'middle', k: 'middle' },
        { id: 'charlie', k: 'charlie' },
        { kind: 'hr' },
        { id: 'title', kind: 'title', v: 'Title' },
        { id: 'delta', k: 'delta' },
      ];
      const edges = ['alpha', 'bravo', 'charlie', 'title', 'delta'];
      for (const [i, id] of edges.entries()) {
        const model = { current: target(id) };
        expect(Cursor.nextBlock(model, blockItems).current, `next from ${id}`).to.eql(
          target(edges[i + 1] ?? id),
        );
        expect(Cursor.previousBlock(model, blockItems).current, `previous from ${id}`).to.eql(
          target(edges[i - 1] ?? id),
        );
      }
    });

    it('skips empty and unaddressable blocks when moving by block edges', () => {
      const blockItems: Item[] = [
        { kind: 'hr' },
        { id: 'alpha', k: 'alpha' },
        { kind: 'hr' },
        { kind: 'hr' },
        { k: 'missing id' },
        { id: 'duplicate', k: 'duplicate:a' },
        { id: 'duplicate', k: 'duplicate:b' },
        { kind: 'hr' },
        { id: 'bravo', k: 'bravo' },
        { kind: 'hr' },
      ];
      const end = target('bravo');
      expect(Cursor.nextBlock({ current: alpha }, blockItems).current).to.eql(end);
      expect(Cursor.previousBlock({ current: end }, blockItems).current).to.eql(alpha);
    });

    it('jumps from stable hr delimiter targets without treating hr as block members', () => {
      const blockItems: Item[] = [items[0], { id: 'cut', kind: 'hr' }, items[2]];
      const model = { current: target('cut') };
      expect(Cursor.nextBlock(model, blockItems).current).to.eql(charlie);
      expect(Cursor.previousBlock(model, blockItems).current).to.eql(alpha);
    });

    it('keeps block-edge navigation isolated to the current sibling scope', () => {
      const blockItems: Item[] = [
        items[0],
        { kind: 'hr' },
        {
          id: 'group',
          kind: 'group',
          items: [{ id: 'one', k: 'one' }, { kind: 'hr' }, { id: 'two', k: 'two' }],
        },
        { kind: 'hr' },
        items[2],
      ];
      const group = target('group');
      const first = target('group', 'one');
      const last = target('group', 'two');
      expect(Cursor.nextBlock({ current: alpha }, blockItems).current).to.eql(group);
      expect(Cursor.nextBlock({ current: group }, blockItems).current).to.eql(charlie);
      expect(Cursor.nextBlock({ current: first }, blockItems).current).to.eql(last);
      expect(Cursor.previousBlock({ current: last }, blockItems).current).to.eql(first);
      const end = { current: last };
      expect(Cursor.nextBlock(end, blockItems)).to.equal(end);
    });

    it('does not move by block edges from empty or unresolved cursor targets', () => {
      const model = { current: target('missing') };
      expect(Cursor.nextBlock({}, items)).to.eql({});
      expect(Cursor.nextBlock(model, items)).to.equal(model);
      expect(Cursor.previousBlock(model, items)).to.equal(model);
    });
  });

  describe('groups', () => {
    it('enters groups and exits one parent at a time', () => {
      const entered = Cursor.enter({ current: bravo }, items);
      const nested = Cursor.enter({ current: two }, items);
      expect(entered.current).to.eql(one);
      expect(nested.current).to.eql(target('group:bravo', 'group:bravo.two', 'bravo.two.a'));
      expect(Cursor.exit(nested).current).to.eql(two);
      expect(Cursor.exit(entered).current).to.eql(bravo);
      expect(Cursor.exit({ current: bravo })).to.eql({});
    });

    it('does not enter leaves or groups without cursor-addressable children', () => {
      const input: Item[] = [{ id: 'group:empty', kind: 'group', items: [{ k: 'missing id' }] }];
      const model = { current: target('group:empty') };
      const leaf = { current: alpha };
      expect(Cursor.scope(input).items[0]?.enterable).to.be.false;
      expect(Cursor.enter(model, input)).to.equal(model);
      expect(Cursor.enter(leaf, items)).to.equal(leaf);
    });
  });

  it('routes data-only cursor commands through cmd', () => {
    const current = Cursor.cmd({}, items, { name: 'cursor:set', payload: { target: alpha } });
    const moved = Cursor.cmd(current, items, { name: 'cursor:next', payload: {} });
    const block = Cursor.cmd(current, items, { name: 'cursor:next-block', payload: {} });
    const edge = Cursor.cmd(current, items, { name: 'cursor:last', payload: {} });
    const cleared = Cursor.cmd(moved, items, { name: 'cursor:exit', payload: {} });
    expect(current.current).to.eql(alpha);
    expect(moved.current).to.eql(bravo);
    expect(block.current).to.eql(charlie);
    expect(edge.current).to.eql(charlie);
    expect(cleared).to.eql({});
  });
});
