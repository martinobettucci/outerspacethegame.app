/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.236 | docs/DESIGN_SYSTEM_APP.md §14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.211 | docs/DESIGN_SYSTEM_APP.md §14.222 | docs/MANUAL_PLAN.md §10.200 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.211 | docs/DESIGN_SYSTEM_APP.md §14.222 | docs/MANUAL_PLAN.md §10.200 */
/** @verifies docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 */
import { readFileSync } from 'node:fs';
import { AUCTION_MARKET_LEVEL, MARKET_SLOTS_BY_LEVEL } from '@atg/shared';
import { describe, expect, it } from 'vitest';
import type { PlanetBuilding } from '../api';
import { interiorLabels } from '../i18n/interiorLabels';
import { resourceName } from '../i18n/terms';
import { busySlots, sampleLots, sampleMarket, type SampleSlot } from '../scenes/three/sideview/sampleRoom';
import { contentSignature } from '../scenes/three/sideview/stage';
import { paceOf, standsBy } from '../scenes/three/sideview/standby';
import { BENCHES, CREW_ASHORE, FIRST_TRADE, type Counter } from './market';
import { hasInterior } from './roomPlan';
import { objectName, roomLine, signText } from './signs';

const levels = [1, 2, 3] as const, pair: SampleSlot = { give: 'water', get: 'steel_l' }, soon = '2030-01-01T00:00:00Z', later = '2031-01-01T00:00:00Z';
const only = (slot: SampleSlot, options: Parameters<typeof sampleMarket>[2] = {}) => sampleMarket(1, [slot], options).market!.counters[0]!;
const pace = (c: Counter) => ('pace' in c ? c.pace : undefined);

describe('what the market reads', () => {
  it('has an inside, from its first works on', () => {
    const site = { key: 'market', status: 'active' } as PlanetBuilding;
    expect(hasInterior(site)).toBe(true);
    expect(hasInterior({ ...site, status: 'constructing' })).toBe(true);
  });
  it('has the sky and the weather of the colony over its square, served or not', () => {
    expect(sampleMarket(1, []).market!.outside).toEqual({ daylight: 1, fall: null });
    const storm = { daylight: 0.1, fall: { kind: 'rain', strength: 1 } } as const;
    for (const workforce of [100, 0]) expect(sampleMarket(2, busySlots(2), { workforce, outside: storm }).market!.outside).toEqual(storm);
    // The room is a place in the open for the view that reads the sky.
    expect(readFileSync(new URL('./InteriorView.tsx', import.meta.url), 'utf8')).toMatch(/const open = .*of === 'market'/);
  });
  it('has one counter for each slot of the level, set up or not', () => {
    for (const level of levels) {
      expect(sampleMarket(level, []).market!.counters).toEqual(Array(MARKET_SLOTS_BY_LEVEL[level]).fill({ kind: 'free' }));
      expect(sampleMarket(level, busySlots(level)).market!.counters.map((c) => c.kind)).toEqual(['pair', 'sale', 'pool'].slice(0, level));
    }
  });
  it('moves with what the slot traded today: still without a trade, quicker near its limit', () => {
    const paces = [0, 1, 50, 99].map((dailyT) => pace(only({ ...pair, dailyT }))!);
    expect(paces[0]).toBe(0); expect(paces[1]).toBeGreaterThanOrEqual(FIRST_TRADE);
    expect(paces).toEqual([...paces].sort((a, b) => a - b)); expect(paces[3]).toBeLessThan(1);
    // Without a limit nothing tells a share: any trade moves the goods.
    expect(pace(only({ ...pair, dailyT: 9, dailyLimitT: 0 }))).toBe(FIRST_TRADE);
  });
  it('stops at the limit of the day, at the limit for good, and with nothing left to hand out', () => {
    expect(only({ ...pair, dailyT: 100 })).toMatchObject({ stop: 'limit', pace: 0 });
    expect(only({ ...pair, dailyT: 5, absoluteLimitT: 40, lifetimeT: 40 })).toMatchObject({ stop: 'limit', pace: 0 });
    expect(only({ ...pair, dailyT: 5 }, { stock: { water: 90 } })).toMatchObject({ stop: 'bare', pace: 0 });
    // What it takes may be missing from the store: customers bring it.
    expect(only({ ...pair, dailyT: 5 }, { stock: { steel_l: 90 } })).toMatchObject({ stop: null });
    // A pool pays from its own reserve.
    expect(only({ x: 'gold', y: 'ore', rx: 50, ry: 100, dailyT: 5 }, { stock: {} })).toMatchObject({ kind: 'pool', stop: null, shares: [0.5, 1] });
  });
  it('waits for the board without a wrong reading, and says when it does not come', () => {
    const early = sampleMarket(1, [{ ...pair, dailyT: 100 }], { board: false });
    expect(early.market!.counters[0]).toMatchObject({ kind: 'pair', stop: null, pace: 0 }); expect(early.notes).toEqual([]);
    expect(sampleMarket(1, [pair], { board: false, unread: true }).notes).toEqual([{ say: 'marketUnread' }]);
    // One reading missed later changes nothing: the last one still stands.
    expect(sampleMarket(1, [pair], { unread: true }).notes).toEqual([]);
  });
  it('puts the sealed auction that ends first on the floor, and no fixed sale', () => {
    const lot = sampleLots.item, floor = (...slots: SampleSlot[]) => sampleMarket(3, slots).market!.floor;
    expect(floor(pair, null, null)).toBeNull();
    expect(floor({ lot }, null, null)).toBeNull();
    expect(floor({ lot, endsAt: later }, { lot, endsAt: soon }, { lot })).toBe(1);
    expect(sampleMarket(1, [{ lot, endsAt: soon }]).market!.floor).toBeNull();
  });
  it('keeps nothing of a sale but its lot: no price, no bid, no date, no seller', () => {
    for (const lot of Object.values(sampleLots)) expect(Object.keys((only({ lot, endsAt: soon }) as Extract<Counter, { kind: 'sale' }>).lot).sort()).toEqual(['hull', 'key', 'kind', 'level', 'name', 'size']);
    expect(JSON.stringify(sampleMarket(2, busySlots(2)))).not.toMatch(/endsAt|reserve|bid|seller/i);
  });
  it('brings customers with the hulls of the world, by its peoples, and none without a hull', () => {
    const who = (hulls: ('s' | 'm' | 'l')[], options = {}) => sampleMarket(3, [pair, pair, { lot: sampleLots.item, endsAt: soon }], { hulls, ...options }).market!.customers;
    expect(who([])).toEqual([]);
    expect(who(['s'])).toHaveLength(CREW_ASHORE.s); expect(who(['l'])).toHaveLength(CREW_ASHORE.l);
    const crowd = who(['l', 'l', 'l', 'l', 'l']), spots = crowd.map((c) => `${c.place} ${c.n} ${c.side}`);
    expect(new Set(spots).size).toBe(crowd.length); expect(crowd.filter((c) => c.place === 'bench')).toHaveLength(BENCHES);
    expect(new Set(who(['l', 'l'], { workers: [90, 0, 0] }).map((c) => c.people))).toEqual(new Set(['human']));
    expect(new Set(who(['l', 'l', 'l']).map((c) => c.people)).size).toBe(3);
    // Whose hull it is does not show.
    expect(who(['s', 'm'])).toEqual(who(['m', 's']));
    expect(JSON.stringify(crowd)).not.toMatch(/visitor|own|ship/);
  });
  it('sends nobody to a counter that is down, and seats nobody without an auction', () => {
    const { customers } = sampleMarket(2, [null, { ...pair, dailyT: 100 }], { hulls: ['l', 'l', 'l'] }).market!;
    expect(new Set(customers.map((c) => c.place))).toEqual(new Set(['lectern', 'gate']));
  });
  it('is lit and staffed on a day without a trade', () => {
    for (const slot of [pair, null, { ...pair, dailyT: 100 }] as SampleSlot[]) { const plan = sampleMarket(1, [slot]); expect(plan.active).toBe(true); expect(paceOf(plan)).toBeUndefined(); expect(standsBy(plan)).toBe(false); }
  });
  it('says one sentence for the counters, the first stop in the order of the panel', () => {
    const limit = { ...pair, dailyT: 100 }, bare: SampleSlot = { give: 'water', get: 'gold' };
    expect(sampleMarket(2, [limit, bare], { stock: { steel_l: 4 } }).notes).toEqual([{ say: 'marketLimit' }]);
    expect(sampleMarket(2, [bare, limit], { stock: { steel_l: 4 } }).notes).toEqual([{ say: 'marketBare', goods: ['gold'] }]);
    expect(sampleMarket(3, busySlots(3)).notes).toEqual([]);
  });
  it.each([
    ['works', 'marketWorks', { status: 'constructing', upgradeTo: 2 }], ['works', 'marketWorks', { status: 'demolishing' }],
    ['repair', 'marketRepair', { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } }], ['closed', 'closed', { condition: { hp: 5, maxHp: 9, abandoned: true } }],
    ['unstaffed', 'unstaffed', { workforce: 0 }],
  ] as const)('is %s and says %s once for %o, with nobody inside', (state, say, patch) => {
    const plan = sampleMarket(3, busySlots(3), { patch });
    expect(plan.market!.state).toBe(state);
    expect(plan.notes.filter((n) => n.say !== 'marketDamaged')).toEqual([{ say }]);
    expect(plan).toMatchObject({ active: false, crew: 0, market: { customers: [] } });
    expect(plan.market!.counters.map(pace).filter(Boolean)).toEqual([]);
  });
  it('tells damage next to the state, but not twice during the repair', () => {
    expect(sampleMarket(1, [pair], { patch: { condition: { hp: 5, maxHp: 9 } } })).toMatchObject({ market: { damaged: true, state: 'running' }, notes: [{ say: 'marketDamaged' }] });
    expect(sampleMarket(1, [pair], { patch: { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } } }).notes).toEqual([{ say: 'marketRepair' }]);
  });
  it('builds nothing again for a trade, and something for a shutter, a lot or a hull', () => {
    const of = (slot: SampleSlot, options = {}) => contentSignature(sampleMarket(1, [slot], options)), same = of(pair);
    expect(of({ ...pair, dailyT: 60 })).toBe(same); expect(of(pair, { stock: { steel_l: 7 } })).toBe(same);
    expect(of({ x: 'gold', y: 'ore', rx: 1, ry: 9 })).toBe(of({ x: 'gold', y: 'ore', rx: 5, ry: 9, dailyT: 3 }));
    for (const other of [of({ ...pair, dailyT: 100 }), of(null), of({ lot: sampleLots.item }), of({ ...pair, get: 'gold' }), of(pair, { hulls: [] })]) expect(other).not.toBe(same);
  });
});

describe('objects and words of the market', () => {
  it('leads each object to a control that exists', () => {
    const by = Object.fromEntries(sampleMarket(3, busySlots(3), { patch: { level: 2 } }).objects.map((o) => [o.id, o.action]));
    expect(by).toMatchObject({ 'desk-shift': { open: 'desk', desk: 'shift' }, 'desk-level': { open: 'desk', desk: 'level' }, 'counter-1': { open: 'desk', desk: 'slot', item: '0' }, 'counter-2': { open: 'sales' }, 'bulk-water': { open: 'stock', resource: 'water' } });
    expect(sampleMarket(3, busySlots(3)).objects.find((o) => o.id === 'counter-3')!.action).toEqual({ open: 'desk', desk: 'pool', item: '2' });
    expect(sampleMarket(2, [null, null]).objects.filter((o) => o.kind === 'counter').map((o) => o.action)).toEqual([{ open: 'desk', desk: 'slot', item: '0' }, { open: 'desk', desk: 'slot', item: '1' }]);
    // One good at two counters is one stock.
    expect(sampleMarket(2, [pair, { give: 'water', get: 'gold' }]).objects.filter((o) => o.kind === 'bulk').map((o) => o.id)).toEqual(['bulk-water', 'bulk-steel_l', 'bulk-gold']);
  });
  it('finds these marks in the panel, and gives the panel the slot of the counter', () => {
    const file = (name: string) => readFileSync(new URL(name, import.meta.url), 'utf8');
    expect(file('../components/panel/PanelBlock.tsx')).toContain('data-use-target');
    expect(file('../components/panel/MarketBlocks.tsx')).toMatch(/target="market"[\s\S]*target="pool"/);
    expect(file('../components/BuildingPanel.tsx')).toContain("order?.desk === 'slot'");
    expect(file('../scenes/PlanetView.tsx')).toContain("sales={() => setView({ kind: 'market', tab: 'auctions', sale: 'live', bodyId: planet.id })}");
  });
  it.each(['en', 'fr'] as const)('names each counter without a figure of the panel, and each stop in one short sentence (%s)', (lang) => {
    const t = interiorLabels[lang], plan = sampleMarket(3, busySlots(3)), names = plan.objects.filter((o) => o.kind === 'counter').map((o) => objectName(o, lang));
    names.forEach((name, i) => { expect(name.match(/\d+/g)?.[0]).toBe(String(i + 1)); expect(name.length, name).toBeLessThan(70); });
    expect(names[0]).toContain(resourceName(lang, 'water')); expect(names[0]).toContain(resourceName(lang, 'steel_l'));
    expect(plan.objects.filter((o) => o.kind === 'counter').map((o) => signText(o, lang))).toEqual(['1', '2', '3']);
    for (const lot of Object.values(sampleLots)) { const o = sampleMarket(1, [{ lot }]).objects.find((x) => x.kind === 'counter')!; expect(objectName(o, lang)).not.toMatch(/_|undefined/); }
    const said = [t.marketWorks, t.marketRepair, t.marketDamaged, t.marketLimit, t.marketUnread, t.marketBare('X')];
    for (const line of said) { expect(line.length, line).toBeGreaterThan(8); expect(line.length, line).toBeLessThan(90); expect(line).toMatch(/\.$/); expect(line).not.toMatch(/\d|;/); }
    expect(new Set(said).size).toBe(6);
    expect(roomLine(sampleMarket(3, [pair, null, null]), lang).match(/\d+/g)).toEqual(['1', '3']);
    expect(roomLine(sampleMarket(1, [null]), lang).match(/\d+/g)).toEqual(['0', '1']);
    expect(t.inside.market.length).toBeGreaterThan(5);
  });
  it('opens auctions at the level of the rule', () => { expect(sampleMarket(AUCTION_MARKET_LEVEL, [{ lot: sampleLots.item, endsAt: soon }, null]).market!.floor).toBe(0); });
});
