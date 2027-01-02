/** @verifies docs/BACKLOG.md#O1-118 | docs/DESIGN_SYSTEM_APP.md §14.209 | docs/MANUAL_PLAN.md §10.187 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM_APP.md §14.183 */
/** @verifies docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM_APP.md §14.183 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @verifies docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.158 | docs/MANUAL_PLAN.md §10.135 */
/** @verifies docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.158 | docs/MANUAL_PLAN.md §10.135 */
/** @verifies docs/BACKLOG.md#O2-41 | docs/GEAR_CATALOG.md §4.2 | docs/DESIGN_SYSTEM_APP.md §14.123 | docs/MANUAL_PLAN.md §10.105 */
/** @verifies docs/BACKLOG.md#O1-60 | docs/GAME_BOOK.md §§9, 18 | docs/DESIGN_GUIDE.md §5 | docs/DESIGN_SYSTEM_APP.md §14.94 | docs/MANUAL_PLAN.md §10.76 */
import { describe, expect, it } from 'vitest';
import { ALL_TECH_KEYS, BUILDINGS, CLIMATE_CRYSTAL, TECH_NODES, type BuildingKey, type TechNodeKey } from '@atg/shared';
import type { PlanetDetail } from '../api';
import { withStore } from '../testkit/fixtures';
import { termsOf, unlockBrief, type BriefWorld } from './unlockBrief';
import { crewWords } from '../i18n/construction';
import { bill, refusalReason, unlockCopy } from './unlockCopy';

const site = (key: BuildingKey, tileIndex: number | null = 0, over = {}) =>
  ({ id: key + tileIndex, key, tileIndex, level: 1, status: 'active', recipe: null, ...over }) as never;

function world(stock: Record<string, number>, over: Omit<Partial<BriefWorld>, 'tech'> & { tech?: object } = {}): BriefWorld {
  const { tech, ...rest } = over;
  return withStore({
    climate: 'temperate',
    stock: Object.fromEntries(Object.entries(stock).map(([k, amount]) => [k, { amount, ratePerDay: 0 }])),
    tiles: 3,
    buildings: [],
    deposits: [],
    colony: { issued: false, stored: 0, port: false, researched: false, cost: { ore: 5 } },
    tech: {
      available: ALL_TECH_KEYS,
      maskAllowed: ALL_TECH_KEYS,
      unlocked: ['mine', 'depot'],
      maxLevel: {},
      ...tech,
    },
    ...rest,
  } as unknown as BriefWorld);
}
const unlock = TECH_NODES.workshop.unlockCost;
const place = BUILDINGS.workshop.placementCost;
const both = { ore: unlock.ore! + place.ore!, silicon: unlock.silicon! + place.silicon! };

describe('unlockBrief', () => {
  it('separates the payment from the construction that follows', () => {
    const brief = unlockBrief(world(both), 'workshop');
    expect(brief.price.map((l) => [l.key, l.need, l.held])).toEqual([
      ['ore', unlock.ore, both.ore],
      ['silicon', unlock.silicon, both.silicon],
    ]);
    expect(brief.build.map((l) => [l.key, l.need, l.held, l.missing])).toEqual([
      ['ore', place.ore, place.ore, 0],
      ['silicon', place.silicon, place.silicon, 0],
    ]);
    expect(brief).toMatchObject({ payable: true, waits: [], site: { kind: 'plot', free: 3, total: 3 } });
  });

  it('warns when the payment itself takes the first hour of the construction, without blocking it', () => {
    const near = unlockBrief(world({ ...both, ore: both.ore - 1 }), 'workshop');
    expect(near.waits).toEqual([]);
    expect(near.build[0]!.missing).toBeCloseTo(1);
    const brief = unlockBrief(world({ ...both, ore: unlock.ore! }), 'workshop');
    expect(brief.payable).toBe(true);
    expect(brief.waits).toEqual(['materials']);
    expect(refusalReason(brief, 'en')).toBeNull();
  });

  it('follows the research discount that the server charges', () => {
    const brief = unlockBrief(world({ ore: 15, silicon: 5 }, { tech: { researchCostFactor: 0.5 } }), 'workshop');
    expect(brief.price.map((l) => l.need)).toEqual([unlock.ore! / 2, unlock.silicon! / 2]);
    expect(brief.payable).toBe(true);
  });

  it('counts free plots, and only warns when none is left', () => {
    const full = world(both, { buildings: [site('mine', 0), site('depot', 1), site('farm', 2)] });
    const brief = unlockBrief(full, 'workshop');
    expect(brief.site).toEqual({ kind: 'plot', free: 0, total: 3 });
    expect(brief.waits).toEqual(['plot']);
    expect(brief.payable).toBe(true);
  });

  it('asks for no plot when the building stands outside the surface', () => {
    const brief = unlockBrief(world({ ore: 99, carbon: 99 }), 'probe_pad');
    expect(brief.site).toEqual({ kind: 'none' });
    expect(brief.waits).toEqual([]);
  });

  it('spends one plan instead of materials', () => {
    const brief = unlockBrief(world(place as never, { tech: { plans: { workshop: 2 } } }), 'workshop', 'plan');
    expect(brief).toMatchObject({ plans: 2, price: [], payable: true, waits: [] });
    expect(unlockBrief(world(place as never), 'workshop', 'plan')).toMatchObject({ plans: 0, payable: false });
  });

  it('puts a foreign design on the shore only, and reads the best plan held', () => {
    const land = site('artificial_land', null, { id: 'land', level: 2 });
    const shore = { limit: 2, buildingId: 'land', plots: 2, used: 0, powered: true, cutAt: null, upkeepCells: 8, restartCells: 1, outAt: null };
    const tech = { available: ['mine', 'depot', 'artificial_land'], plans: { workshop: 3 }, schemas: { workshop: { 1: 2, 2: 1 } } };
    const open = unlockBrief(world(place as never, { tech, buildings: [land], land: shore } as never), 'workshop', 'plan');
    expect(open).toMatchObject({ payable: true, waits: [], site: { kind: 'shore', free: 2, total: 2 }, schema: { level: 2 } });
    // Where it goes stands once in the review, in its own part.
    expect(open.schema!.lines('en')).toEqual(['The reader takes the L2 plan.', 'Reading it teaches the design up to L2.']);
    const bare = unlockBrief(world(place as never, { tech, land: { ...shore, buildingId: null, plots: 0 } } as never), 'workshop', 'plan');
    expect(bare.waits).toEqual(['shore']);
    const none = unlockBrief(world(place as never, { tech, land: null } as never), 'workshop', 'plan');
    expect(none.waits).toContain('never');
  });

  it('agrees again when another plan would be read', () => {
    const at = (schemas: object) => termsOf(unlockBrief(world(place as never, { tech: { available: ['mine'], plans: { workshop: 1 }, schemas: { workshop: schemas } } }), 'workshop', 'plan'));
    expect(at({ 1: 1 })).not.toBe(at({ 3: 1 }));
  });

  it('needs a military district for a unit and a spaceport for colonizers', () => {
    const rich = { ore: 999, steel_l: 999, fuel_cells: 999 };
    const open = { tech: { unlocked: ['mine', 'workshop'] } };
    expect(unlockBrief(world(rich, open), 'unit_turret_light').waits).toEqual(['district']);
    expect(
      unlockBrief(world(rich, { ...open, buildings: [site('military_district')] }), 'unit_turret_light').waits,
    ).toEqual([]);
    expect(unlockBrief(world(rich), 'colony_program').waits).toEqual(['port']);
    expect(unlockBrief(world({ ...rich, ore: 100 }, { buildings: [site('spaceport')] }), 'colony_program').waits).toEqual([]);
  });

  it('names a missing or tapped crystal deposit', () => {
    const rich = { ore: 999, lithium: 999 };
    const crystal = CLIMATE_CRYSTAL.temperate;
    const deposits = [{ resource: crystal }] as never;
    expect(unlockBrief(world(rich), 'crystal_extractor').waits).toEqual(['deposit']);
    expect(unlockBrief(world(rich, { deposits }), 'crystal_extractor').waits).toEqual([]);
    const tapped = [site('crystal_extractor', 0, { recipe: 'extract:' + crystal })];
    expect(unlockBrief(world(rich, { deposits, buildings: tapped }), 'crystal_extractor').waits).toEqual(['deposit']);
  });

  it('refuses the surface of an artificial world to a mine', () => {
    const made = world({ ore: 99 }, { civil: { artificial: true } as PlanetDetail['civil'], tech: { unlocked: [] } });
    expect(unlockBrief(made, 'mine').waits).toEqual(['surface']);
  });

  it('warns for a copy on any world and for the first hour of a building', () => {
    const line = site('smelter', 0, { level: 3 });
    expect(unlockBrief(world({ ...unlock } as never, { buildings: [line] }), 'workshop')).toMatchObject({ instalments: false, waits: ['materials'] });
    const kit = (Object.keys(TECH_NODES) as TechNodeKey[]).find((key) => TECH_NODES[key].kind === 'accessory')!;
    expect(unlockBrief(world({ ore: 1 }, { buildings: [line] }), kit).instalments).toBe(true);
    expect(unlockBrief(world({ ore: 1 }), kit).instalments).toBe(true);
  });

  it('takes a programme delivery out of the stock left for the construction', () => {
    const [steel] = [BUILDINGS.terraformer.placementCost.steel_h!];
    const held = world({ steel_h: steel, fuel_cells: 9999, [CLIMATE_CRYSTAL.temperate]: 9999 });
    expect(unlockBrief(held, 'terraformer', 'instalments').waits).toEqual([]);
    const brief = unlockBrief(held, 'terraformer', 'instalments', { steel_h: steel - 1 });
    expect(brief.build.find((l) => l.key === 'steel_h')).toMatchObject({ need: steel, held: 1, missing: steel - 1 });
    expect(brief.waits).toEqual(['materials']);
  });

  it.each([
    [{ available: [] }, { why: 'dna' }, 'The DNA of this world lacks this technology.'],
    [{ maskAllowed: [] }, { why: 'governance' }, 'The government of this world does not allow it.'],
    [{ unlocked: [] }, { why: 'prerequisite', needs: ['mine'] }, 'First unlock: Mine.'],
  ])('explains what forbids the unlock %#', (tech, bar, words) => {
    const brief = unlockBrief(world(both, { tech }), 'workshop');
    expect(brief.bar).toEqual(bar);
    expect(refusalReason(brief, 'en')).toBe(words);
  });

  it('has a price, a grant and a place for every technology in both languages', () => {
    for (const node of ALL_TECH_KEYS as TechNodeKey[]) {
      const brief = unlockBrief(world({}), node);
      expect(brief.price.length, node).toBeGreaterThan(0);
      if (brief.kind === 'study') {
        expect(brief, node).toMatchObject({ build: [], site: { kind: 'none' }, waits: [], instalments: false });
        expect(TECH_NODES[node].kind).toBe('study');
        continue;
      }
      expect(brief.build.length, node).toBeGreaterThan(0);
      for (const lang of ['en', 'fr'] as const) {
        expect(bill(brief.price, lang)).not.toMatch(/crystal_any|undefined|NaN|_/);
        expect(unlockCopy[lang].grant[brief.kind]('X', 'Aube')).toContain('Aube');
      }
    }
  });

  it('names the site that makes an accessory, and the bill of one copy', () => {
    const kit = (tech: object, buildings: BriefWorld['buildings'] = []) =>
      unlockBrief(world({ steel_l: 50 }, { tech, buildings }), 'gear_hull_patch_kit');
    const known = { unlocked: ['mine', 'workshop'] };
    const ready = kit(known, [site('workshop', 0, { level: 2 })]);
    expect(ready.kind).toBe('accessory');
    expect(ready.price).toEqual([{ key: 'steel_l', need: 40, held: 50, missing: 0 }]);
    // 10 T are left after the study, and one copy takes 20 T.
    expect(ready.build).toEqual([{ key: 'steel_l', need: 20, held: 10, missing: 10 }]);
    expect(ready.site).toEqual({ kind: 'host', key: 'workshop', level: 2, open: true });
    expect(ready.waits).toEqual(['copy']);
    // A workshop of level 1 does not make an accessory: the site waits for its level.
    expect(kit(known, [site('workshop')]).site).toEqual({ kind: 'host', key: 'workshop', level: 2, open: false });
    expect(kit(known).waits).toEqual(['copy', 'host']);
    expect(kit({ unlocked: ['mine'] }).bar).toEqual({ why: 'prerequisite', needs: ['workshop'] });
  });

  it('sees a new price, and ignores a new stock', () => {
    const terms = termsOf(unlockBrief(world(both), 'workshop'));
    expect(termsOf(unlockBrief(world({ ore: 1 }), 'workshop'))).toBe(terms);
    expect(termsOf(unlockBrief(world(both, { tech: { researchCostFactor: 0.9 } }), 'workshop'))).not.toBe(terms);
  });
});

// @verifies docs/BACKLOG.md#O1-118 | docs/DESIGN_SYSTEM_APP.md §14.209
describe('an unlock belongs to its planet', () => {
  it.each([
    ['en', 'building', 'Only Aube learns to build Thing, for good. Nothing is built yet.'],
    ['en', 'unit', 'Only Aube learns to build Thing, for good. No unit is delivered.'],
    ['en', 'accessory', 'Only Aube learns to make Thing, for good. No copy is delivered.'],
    ['fr', 'building', 'Seule la planète Aube apprend à construire, pour toujours\u00a0: Thing. Rien n’est encore bâti.'],
    ['fr', 'unit', 'Seule la planète Aube apprend à construire, pour toujours\u00a0: Thing. Aucune unité n’est livrée.'],
    ['fr', 'accessory', 'Seule la planète Aube apprend à fabriquer, pour toujours\u00a0: Thing. Aucun exemplaire n’est livré.'],
  ] as const)('says in %s that only this world learns a %s', (lang, kind, said) => {
    expect(unlockCopy[lang].grant[kind]('Thing', 'Aube')).toBe(said);
  });

  it.each(['en', 'fr'] as const)('names the world of a study once (%s)', (lang) => {
    expect(crewWords[lang].applies('Prefabrication I', 'Aube').split('Aube')).toHaveLength(2);
  });
});
