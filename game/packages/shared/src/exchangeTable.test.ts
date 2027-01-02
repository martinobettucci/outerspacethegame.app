/** @spec docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/DAT.md §14.186 */
/** @verifies docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/DAT.md §14.186 */
import { describe, expect, it } from 'vitest';
import { announcementGood, ANNOUNCEMENT_FAMILIES } from './announcements.js';
import {
  balanceHolds, fits, goodsOf, goodsValue, lineId, mergeGoods, tableHere, TABLE_GRACE_MS, trimOffer, validLine,
  type TableCharacter, type TableFleet, type TableHull, type TableLine,
} from './exchangeTable.js';
import { GEAR } from './items.js';
import { ALL_RESOURCE_IDS } from './resources.js';
import { emptyResidents, headcount, residentNeeds, residentTotals, type Residents } from './residents.js';
import { containersUsedTotal } from './ships.js';
import { ALL_UNIT_KEYS, UNITS } from './units.js';

const folk = (human: Partial<Residents['human']>, vess: Partial<Residents['vess']> = {}, forged: Partial<Residents['forged']> = {}) => {
  const r = emptyResidents();
  Object.assign(r.human, human);
  Object.assign(r.vess, vess);
  Object.assign(r.forged, forged);
  return r;
};
const hull = (id: string, over: Partial<TableHull> = {}): TableHull => ({
  id, name: id, category: 'cargo', size: 'm', containers: 10, cargo: {}, items: [], units: [], packed: [], sealed: 0,
  mounted: [], seats: 0, residents: emptyResidents(), trades: {}, origin: null, founding: false, party: false, ...over,
});
const fleet = (player: string, hulls: TableHull[], over: Partial<TableFleet> = {}): TableFleet =>
  ({ player, hulls, characters: [], days: 10, allowance: null, ...over });
const face: TableCharacter = { id: 'c1', bar: null,
  card: { role: 'pilot', people: 'vess', rarity: 'rare', rolls: { speed: 0.1 }, gender: 'she', face: 2 } };
const res = (ship: string, key: string, tons: number): TableLine => ({ kind: 'resource', ship, key, tons });
const people = (ship: string, group: Residents): TableLine => ({ kind: 'people', ship, people: group });
const food = { food_1: 100, water: 100, oxygen: 100 };
const load = (h: TableHull) => containersUsedTotal(h.cargo, h.items.map(i => i.key),
  h.sealed + [...h.units, ...h.packed].reduce((n, v) => n + { s: 1, m: 2, l: 4 }[v.size], 0));

describe('O3.16 · what can be put on the table', () => {
  it('admits every resource, every piece of the catalogue with its level and every packed unit', () => {
    const units = ALL_UNIT_KEYS.flatMap(key => Array.from({ length: UNITS[key].levels }, (_, i) =>
      ({ id: `${key}-${i + 1}`, key, level: i + 1, hp: 10, size: UNITS[key].size, bar: null })));
    const packed = [{ id: 'bee', key: 'combat_s' as const, name: 'Bee', size: 's' as const, hp: 5, maxHp: 9, equipment: ['armor_l1'], bar: null }];
    const pieces = Object.keys(GEAR).map((key, i) => ({ key, id: `i${i}` }));
    const own = fleet('a', [hull('h', { cargo: Object.fromEntries(ALL_RESOURCE_IDS.map(k => [k, 2])), items: pieces, units, packed })]);
    const lines: TableLine[] = [
      ...ALL_RESOURCE_IDS.map(k => res('h', k, 0.5)),
      ...pieces.map((p): TableLine => ({ kind: 'item', ship: 'h', key: p.key, count: 1 })),
      ...units.map((u): TableLine => ({ kind: 'unit', ship: 'h', id: u.id })),
      { kind: 'hull', ship: 'h', id: 'bee' },
    ];
    expect(lines.every(validLine)).toBe(true);
    expect(trimOffer(own, lines)).toEqual(lines);
    const { mine, theirs } = balanceHolds(own, fleet('b', [hull('x', { containers: 9999 })]), lines, []);
    expect(fits(theirs.short)).toBe(true);
    expect(mine.hulls[0]!.items).toEqual([]);
    expect(theirs.hulls[0]!.items).toEqual(pieces);
    expect(theirs.hulls[0]!.units.map(u => u.id).sort()).toEqual(units.map(u => u.id).sort());
    expect(theirs.hulls[0]!.packed).toEqual(packed);
    for (const k of ALL_RESOURCE_IDS) {
      expect(mine.hulls[0]!.cargo[k]).toBe(1.5);
      expect(theirs.hulls[0]!.cargo[k]).toBe(0.5);
    }
    const seen = new Set(goodsOf(own, lines).flatMap(g => 'key' in g ? [announcementGood(g.kind === 'unit' ? `${g.key}:${g.level}` : g.key)?.family] : []));
    for (const family of ANNOUNCEMENT_FAMILIES) expect(seen).toContain(family);
  });

  it('refuses forged amounts and identities', () => {
    for (const tons of [NaN, Infinity, -1, 0, 1e-9, 2e6]) expect(validLine(res('h', 'ore', tons))).toBe(false);
    expect(validLine(res('h', 'gold_bars', 1))).toBe(false);
    expect(validLine(res('h', '__proto__', 1))).toBe(false);
    for (const count of [0, -1, 1.5, NaN]) expect(validLine({ kind: 'item', ship: 'h', key: 'armor_l1', count })).toBe(false);
    expect(validLine({ kind: 'item', ship: 'h', key: 'constructor', count: 1 })).toBe(false);
    expect(validLine(people('h', emptyResidents()))).toBe(false);
    expect(validLine(people('h', folk({ actives: 1.5 })))).toBe(false);
    expect(validLine(people('h', folk({ actives: -1, children: 5 })))).toBe(false);
  });

  it('cuts a line to what is left and removes what is gone or held back', () => {
    const own = fleet('a', [hull('h', {
      cargo: { ore: 3 }, items: [{ key: 'armor_l1', id: null }], residents: folk({ actives: 4 }), seats: 10, origin: 'w',
      units: [{ id: 'u', key: 'turret_light', level: 1, hp: 1, size: 's', bar: 'sale' }],
    })], { characters: [face, { ...face, id: 'c2', bar: 'post' }] });
    const kept = trimOffer(own, [
      res('h', 'ore', 5), res('gone', 'ore', 1), res('h', 'water', 1),
      { kind: 'item', ship: 'h', key: 'armor_l1', count: 3 },
      { kind: 'unit', ship: 'h', id: 'u' }, { kind: 'unit', ship: 'h', id: 'never' },
      people('h', folk({ actives: 9 }, { actives: 1 })),
      { kind: 'character', id: 'c1' }, { kind: 'character', id: 'c2' },
    ]);
    expect(kept).toEqual([
      res('h', 'ore', 3), { kind: 'item', ship: 'h', key: 'armor_l1', count: 1 },
      people('h', folk({ actives: 4 })), { kind: 'character', id: 'c1' },
    ]);
    expect(trimOffer(own, kept)).toEqual(kept);
  });

  it('keeps founders, a ground party and their hull out', () => {
    const group = people('h', folk({ actives: 1 }));
    for (const over of [{ founding: true }, { party: true }]) {
      const own = fleet('a', [hull('h', { category: 'civil', seats: 9, residents: folk({ actives: 4 }), origin: 'w', ...over })]);
      expect(trimOffer(own, [group])).toEqual([]);
    }
  });

  it('names a line by its source, so one good cannot be written twice', () => {
    expect(lineId(res('h', 'ore', 1))).toBe(lineId(res('h', 'ore', 2)));
    expect(new Set([res('h', 'ore', 1), res('i', 'ore', 1), res('h', 'water', 1), people('h', folk({ actives: 1 }))].map(lineId)).size).toBe(4);
  });
});

describe('O3.16 · places in the holds of the receiver', () => {
  it('uses the slack of an open container and the room that outgoing goods leave', () => {
    const a = fleet('a', [hull('h', { containers: 3, cargo: { ore: 3 } })]);
    const b = fleet('b', [hull('x', { containers: 2, cargo: { water: 1, ore: 0.4 } })]);
    // 0.6 T tops up the ore. The water leaves its container to 1 T more.
    const { mine, theirs } = balanceHolds(a, b, [res('h', 'ore', 1.6)], [res('x', 'water', 1)]);
    expect(fits(theirs.short) && fits(mine.short)).toBe(true);
    expect(theirs.hulls[0]!.cargo.ore).toBeCloseTo(2, 12);
    expect(theirs.hulls[0]!.cargo.water).toBeUndefined();
    expect(mine.hulls[0]!.cargo).toEqual({ ore: 1.4, water: 1 });
  });

  it('spreads a load over several ships and tells only the missing tonnes', () => {
    const a = fleet('a', [hull('h', { containers: 40, cargo: { ore: 30 } })]);
    const b = fleet('b', [hull('x', { containers: 10, cargo: { water: 2 } }), hull('y', { containers: 10 })]);
    expect(balanceHolds(a, b, [res('h', 'ore', 18)], []).theirs.short).toEqual({});
    expect(balanceHolds(a, b, [res('h', 'ore', 30)], []).theirs.short).toEqual({ tons: 12 });
  });

  it('puts large vehicles first, so a fit is never missed by the order of the lines', () => {
    const unit = (id: string, size: 's' | 'm' | 'l') => ({ id, key: 'turret_light' as const, level: 1, hp: 1, size, bar: null });
    const a = fleet('a', [hull('h', { containers: 99, units: [unit('s1', 's'), unit('s2', 's'), unit('m', 'm'), unit('l', 'l')], cargo: { ore: 1 } })]);
    const lines: TableLine[] = [res('h', 'ore', 1), ...['s1', 's2', 'm', 'l'].map((id): TableLine => ({ kind: 'unit', ship: 'h', id }))];
    const two = fleet('b', [hull('x', { containers: 4 }), hull('y', { containers: 5 })]);
    expect(balanceHolds(a, two, lines, []).theirs.short).toEqual({});
    const split = fleet('b', [hull('x', { containers: 3 }), hull('y', { containers: 3 }), hull('z', { containers: 3 })]);
    expect(balanceHolds(a, split, lines, []).theirs.short).toEqual({ vehicles: 1 });
  });

  it('counts sealed freight as occupied and never moves it', () => {
    const b = fleet('b', [hull('x', { containers: 5, sealed: 4 })]);
    const a = fleet('a', [hull('h', { cargo: { ore: 9 } })]);
    expect(balanceHolds(a, b, [res('h', 'ore', 3)], []).theirs.short).toEqual({ tons: 2 });
  });

  it('conserves every good on random swaps and never overloads a hull that it says fits', () => {
    let seed = 7;
    const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    const make = (p: string) => fleet(p, Array.from({ length: 3 }, (_, i) => hull(p + i, {
      containers: 4 + Math.floor(rnd() * 12), cargo: { ore: rnd() * 2, water: rnd() * 2 },
      items: Array.from({ length: Math.floor(rnd() * 3) }, (_, n) => ({ key: 'armor_l1', id: `${p}${i}${n}` })),
    })));
    let fitting = 0;
    for (let n = 0; n < 400; n++) {
      const a = make('a'), b = make('b');
      const offer = (f: TableFleet) => trimOffer(f, f.hulls.flatMap((h): TableLine[] => [
        res(h.id, 'ore', rnd() * 3 + 0.01), { kind: 'item', ship: h.id, key: 'armor_l1', count: 2 }]));
      const out = balanceHolds(a, b, offer(a), offer(b));
      if (!fits(out.mine.short) || !fits(out.theirs.short)) continue;
      fitting++;
      const total = (hs: TableHull[], k: string) => hs.reduce((sum, h) => sum + (h.cargo[k] ?? 0), 0);
      const after = [...out.mine.hulls, ...out.theirs.hulls], before = [...a.hulls, ...b.hulls];
      expect(total(after, 'ore')).toBeCloseTo(total(before, 'ore'), 9);
      expect(total(after, 'water')).toBeCloseTo(total(before, 'water'), 9);
      expect(after.flatMap(h => h.items.map(i => i.id)).sort()).toEqual(before.flatMap(h => h.items.map(i => i.id)).sort());
      for (const h of after) expect(load(h)).toBeLessThanOrEqual(h.containers);
    }
    expect(fitting).toBeGreaterThan(100);
  });
});

describe('O3.16 · people who change ship', () => {
  const crowd = folk({ children: 3, actives: 10, seniors: 2 }, { actives: 5 });
  const from = fleet('a', [hull('h', { category: 'civil', seats: 40, residents: crowd, origin: 'w', cargo: { ...food },
    containers: 999, trades: { active: { engineer: 5, medic: 1 }, senior: { medic: 2 } } })]);
  const seats = (over: Partial<TableHull> = {}) => hull('x', { category: 'civil', seats: 40, containers: 400, cargo: { ...food }, ...over });

  it('takes peoples, ages, trades and the world of origin with the group', () => {
    const group = folk({ children: 1, actives: 4, seniors: 2 }, { actives: 2 });
    const { mine, theirs } = balanceHolds(from, fleet('b', [seats()]), [people('h', group)], []);
    expect(fits(theirs.short)).toBe(true);
    const [left] = mine.hulls, [got] = theirs.hulls;
    expect(got!.residents).toEqual(group);
    expect(got!.origin).toBe('w');
    expect(headcount(residentTotals(left!.residents)) + headcount(residentTotals(got!.residents))).toBe(20);
    const total = (key: 'engineer' | 'medic') => (left!.trades.active?.[key] ?? 0) + (got!.trades.active?.[key] ?? 0);
    expect([total('engineer'), total('medic')]).toEqual([5, 1]);
    expect(got!.trades.senior).toEqual({ medic: 2 });
  });

  it('asks for a free seat on a hull with nobody from another world', () => {
    const lines = [people('h', folk({ actives: 10 }))];
    const short = (h: TableHull) => balanceHolds(from, fleet('b', [h]), lines, []).theirs.short;
    expect(short(seats({ seats: 7 }))).toEqual({ berths: 3 });
    expect(short(seats({ residents: folk({ actives: 1 }), origin: 'w' }))).toEqual({});
    expect(short(seats({ residents: folk({ actives: 1 }), origin: 'other' }))).toEqual({ berths: 10 });
    expect(short(seats({ residents: folk({ actives: 1 }), origin: 'w', founding: true }))).toEqual({ berths: 10 });
    expect(short(hull('x', { cargo: { ...food }, containers: 400 }))).toEqual({ berths: 10 });
  });

  it('lets two groups swap full hulls, since those who leave free their seats', () => {
    const b = fleet('b', [seats({ seats: 20, residents: folk({ actives: 20 }), origin: 'v' })]);
    const out = balanceHolds(from, b, [people('h', crowd)], [people('x', folk({ actives: 20 }))]);
    expect(fits(out.mine.short) && fits(out.theirs.short)).toBe(true);
    expect(out.mine.hulls[0]!.origin).toBe('v');
    expect(out.theirs.hulls[0]!.origin).toBe('w');
  });

  it('splits one group over two hulls without losing anybody', () => {
    const b = fleet('b', [seats({ id: 'x', seats: 12 }), seats({ id: 'y', seats: 8 })]);
    const { theirs } = balanceHolds(from, b, [people('h', crowd)], []);
    expect(fits(theirs.short)).toBe(true);
    const sum = theirs.hulls.map(h => residentTotals(h.residents));
    expect(sum.map(headcount)).toEqual([12, 8]);
    expect(sum[0]!.children + sum[1]!.children).toBe(3);
    expect(sum[0]!.seniors + sum[1]!.seniors).toBe(2);
    expect(theirs.hulls.reduce((n, h) => n + headcount(h.residents.vess), 0)).toBe(5);
  });

  it('needs their meals, water and air for the way home in any docked hold', () => {
    const group = folk({ actives: 10 });
    const need = residentNeeds(group, true, 0);
    const bare = fleet('b', [seats({ cargo: {} })], { days: 20 });
    const { short } = balanceHolds(from, bare, [people('h', group)], []).theirs;
    expect(short.water).toBeCloseTo(need.water * 20, 9);
    expect(short.oxygen).toBeCloseTo(need.oxygen * 20, 9);
    expect(short.food).toBeCloseTo(need.food * 20, 9);
    // A small civil hull has one container. Its fleet flies home with it.
    const small = seats({ containers: 1, cargo: {} });
    const beside = fleet('b', [small, hull('y', { containers: 999, cargo: { ...food } })], { days: 20 });
    expect(balanceHolds(from, beside, [people('h', group)], []).theirs.short).toEqual({});
    const packed = [people('h', group), res('h', 'food_1', 9), res('h', 'water', 9), res('h', 'oxygen', 9)];
    expect(balanceHolds(from, fleet('b', [small, hull('y', { containers: 99 })], { days: 20 }), packed, []).theirs.short).toEqual({});
    // The same stores do not count twice for the passengers already aboard.
    const crowded = fleet('b', [seats({ cargo: {}, residents: group, origin: 'w' }),
      hull('y', { containers: 99, cargo: { ...food, water: need.water * 30 } })], { days: 20 });
    expect(balanceHolds(from, crowded, [people('h', group)], []).theirs.short).toEqual({ water: expect.closeTo(need.water * 10, 9) });
    // Nobody comes aboard: the table asks nothing for them.
    expect(balanceHolds(from, crowded, [res('h', 'ore', 0.1)], []).theirs.short).toEqual({});
    // Forged on standby travel without cells.
    const forged = fleet('a', [hull('h', { category: 'civil', seats: 9, residents: folk({}, {}, { actives: 4 }), origin: 'w' })]);
    expect(balanceHolds(forged, bare, [people('h', folk({}, {}, { actives: 4 }))], []).theirs.short).toEqual({});
  });
});

describe('O3.16 · what each side reads', () => {
  it('merges the goods of the fleet without naming a ship', () => {
    const own = fleet('a', [hull('h', { cargo: { ore: 3 } }), hull('i', { cargo: { ore: 3 }, items: [{ key: 'armor_l1', id: 'k' }] })], { characters: [face] });
    const goods = goodsOf(own, [res('h', 'ore', 1), res('i', 'ore', 2), { kind: 'item', ship: 'i', key: 'armor_l1', count: 1 }, { kind: 'character', id: 'c1' }]);
    const seen = mergeGoods(goods);
    expect(seen).toEqual([{ kind: 'resource', key: 'ore', tons: 3 }, { kind: 'item', key: 'armor_l1', count: 1 }, { kind: 'character', card: face.card }]);
    expect(JSON.stringify(seen)).not.toMatch(/"(ship|id|line)"/);
  });

  it('values both sides in one unit and gives people no price', () => {
    const totals = { fuel_cells: 100, ore: 100, steel_l: 100 };
    expect(goodsValue([{ kind: 'resource', key: 'fuel_cells', tons: 4 }], totals)).toBeCloseTo(4, 9);
    expect(goodsValue([{ kind: 'resource', key: 'fuel_cells', tons: 4 }, { kind: 'people', people: folk({ actives: 9 }), trades: {} }], totals)).toBeCloseTo(4, 9);
    expect(goodsValue([{ kind: 'character', card: { ...face.card, rarity: 'legendary' } }], totals))
      .toBeGreaterThan(goodsValue([{ kind: 'character', card: face.card }], totals));
    expect(goodsValue([{ kind: 'item', key: 'armor_l1', count: 2 }], totals)).toBeCloseTo(2 * goodsValue([{ kind: 'item', key: 'armor_l1', count: 1 }], totals), 9);
  });

  it('reports the tonnes above the daily limit of a new account', () => {
    const a = fleet('a', [hull('h', { cargo: { ore: 9 } })]);
    const b = fleet('b', [hull('x')], { allowance: 3 });
    expect(balanceHolds(a, b, [res('h', 'ore', 5)], []).theirs.short).toEqual({ allowance: 2 });
  });

  it('keeps a seat through a short cut and gives it up at the end of the grace', () => {
    expect(tableHere(1000, 1000 + TABLE_GRACE_MS)).toBe(true);
    expect(tableHere(1000, 1001 + TABLE_GRACE_MS)).toBe(false);
    expect(tableHere(null, 1000)).toBe(false);
  });

  it('answers a table of 64 ships a side and 200 lines each within one frame', () => {
    const big = (p: string) => fleet(p, Array.from({ length: 64 }, (_, i) => hull(p + i, {
      containers: 400, cargo: { ore: 20, water: 20, steel_l: 20, fuel_cells: 20 } })));
    const a = big('a'), b = big('b');
    const lines = (f: TableFleet) => f.hulls.flatMap(h => ['ore', 'water', 'steel_l', 'fuel_cells'].map(k => res(h.id, k, 1.5))).slice(0, 200);
    const from = performance.now();
    for (let i = 0; i < 20; i++) balanceHolds(a, b, trimOffer(a, lines(a)), trimOffer(b, lines(b)));
    expect((performance.now() - from) / 20).toBeLessThan(50);
  });
});
